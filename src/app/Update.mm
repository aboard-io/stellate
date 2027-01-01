// SPDX-License-Identifier: MIT
// What is asked of GitHub: the list of releases, and the file of one. Nothing is sent but the request.
//
// What has to be true of a release before it is put in this app's place:
//   its tag is mac-vX.Y.Z, above this app's version, and it is neither a draft nor a trial;
//   its Stellate.zip comes from the repository's own address, and has the size and the SHA-256 that GitHub gives for it;
//   the app in it has this app's id, and the version of the tag;
//   it is signed with a Developer ID, whole, and by the same team as this app if this app has one.
// A new app goes in by changing places with this one in a single step, so there is always a whole app there.
#import "Update.h"
#import "Shell.h"
#import <CommonCrypto/CommonDigest.h>
#import <Security/Security.h>
#include <sys/stdio.h>

static NSString *const File = @"Stellate.zip";
#define S88_REPO "https://github.com/aboard-io/stellate/releases"

#if S88_APP_TEST
static NSString *env(const char *name) { return NSProcessInfo.processInfo.environment[@(name)]; }
#endif
static NSString *feed() {
#if S88_APP_TEST
    return env("S88_RELEASES") ?: @""; // (a test has releases of its own, and asks nobody)
#else
    return @"https://api.github.com/repos/aboard-io/stellate/releases?per_page=100";
#endif
}
static NSString *from() {
#if S88_APP_TEST
    return @"file:///";
#else
    return @S88_REPO "/download/";
#endif
}

static NSError *trouble(NSString *what) { return [NSError errorWithDomain:@"Stellate" code:1 userInfo:@{ NSLocalizedDescriptionKey : what }]; }

/// The newest release above MINE: {version, url, size, digest}, or nil
static NSDictionary *newest(NSData *json, NSString *mine) {
    NSArray *all = [NSJSONSerialization JSONObjectWithData:json options:0 error:nil];
    if (![all isKindOfClass:NSArray.class]) return nil;
    NSRegularExpression *tag = [NSRegularExpression regularExpressionWithPattern:@"^mac-v([0-9]{1,6}\\.[0-9]{1,6}\\.[0-9]{1,6})$" options:0 error:nil];
    NSDictionary *best = nil;
    for (NSDictionary *r in all) {
        if (![r isKindOfClass:NSDictionary.class] || [r[@"draft"] boolValue] || [r[@"prerelease"] boolValue]) continue;
        NSString *name = [r[@"tag_name"] isKindOfClass:NSString.class] ? r[@"tag_name"] : @"";
        NSTextCheckingResult *m = [tag firstMatchInString:name options:0 range:NSMakeRange(0, name.length)];
        if (!m || ![r[@"assets"] isKindOfClass:NSArray.class]) continue;
        NSString *version = [name substringWithRange:[m rangeAtIndex:1]];
        if ([version compare:best ? best[@"version"] : mine options:NSNumericSearch] != NSOrderedDescending) continue;
        for (NSDictionary *a in r[@"assets"]) {
            if (![a isKindOfClass:NSDictionary.class] || ![a[@"name"] isEqual:File]) continue;
            NSString *url = a[@"browser_download_url"], *digest = a[@"digest"];
            if ([url isKindOfClass:NSString.class] && [url hasPrefix:from()] && [digest isKindOfClass:NSString.class] && [digest hasPrefix:@"sha256:"] &&
                digest.length == 71 && [a[@"size"] isKindOfClass:NSNumber.class])
                best = @{ @"version" : version, @"url" : url, @"digest" : [digest substringFromIndex:7].lowercaseString, @"size" : a[@"size"] };
        }
    }
    return best;
}

static NSString *sha256(NSURL *file) {
    NSFileHandle *f = [NSFileHandle fileHandleForReadingFromURL:file error:nil];
    if (!f) return nil;
    CC_SHA256_CTX c;
    CC_SHA256_Init(&c);
    for (BOOL more = YES; more;) @autoreleasepool {
        NSData *d = [f readDataUpToLength:1 << 20 error:nil];
        if (!d) return nil;
        CC_SHA256_Update(&c, d.bytes, CC_LONG(d.length));
        more = d.length > 0;
    }
    unsigned char x[CC_SHA256_DIGEST_LENGTH];
    CC_SHA256_Final(x, &c);
    NSMutableString *s = [NSMutableString string];
    for (const unsigned char b : x) [s appendFormat:@"%02x", b];
    return s;
}

/// The team that signed this app, or nil (an app that was built here)
static NSString *team() {
    SecCodeRef me = nullptr;
    SecStaticCodeRef at = nullptr;
    CFDictionaryRef info = nullptr;
    NSString *name = nil;
    if (SecCodeCopySelf(kSecCSDefaultFlags, &me) == errSecSuccess && SecCodeCopyStaticCode(me, kSecCSDefaultFlags, &at) == errSecSuccess &&
        SecCodeCopySigningInformation(at, kSecCSSigningInformation, &info) == errSecSuccess)
        name = [((__bridge NSDictionary *)info)[(__bridge id)kSecCodeInfoTeamIdentifier] copy];
    if (info) CFRelease(info);
    if (at) CFRelease(at);
    if (me) CFRelease(me);
    return name;
}

static BOOL signedRight(NSURL *app) {
    NSMutableString *must = [NSMutableString stringWithFormat:@"identifier \"%@\"", NSBundle.mainBundle.bundleIdentifier];
    BOOL apple = YES;
#if S88_APP_TEST
    apple = env("S88_UPDATE_STRICT") != nil; // (a test has no certificate)
#endif
    if (apple) [must appendString:@" and anchor apple generic and certificate 1[field.1.2.840.113635.100.6.2.6] exists"
                                  @" and certificate leaf[field.1.2.840.113635.100.6.1.13] exists"]; // (a Developer ID)
    if (NSString *t = team()) [must appendFormat:@" and certificate leaf[subject.OU] = \"%@\"", t];
    SecStaticCodeRef code = nullptr;
    SecRequirementRef need = nullptr;
    const BOOL ok = SecStaticCodeCreateWithPath((__bridge CFURLRef)app, kSecCSDefaultFlags, &code) == errSecSuccess &&
        SecRequirementCreateWithString((__bridge CFStringRef)must, kSecCSDefaultFlags, &need) == errSecSuccess &&
        SecStaticCodeCheckValidity(code, kSecCSCheckAllArchitectures | kSecCSCheckNestedCode | kSecCSStrictValidate, need) == errSecSuccess;
    if (code) CFRelease(code);
    if (need) CFRelease(need);
    return ok;
}

static NSDictionary *about(NSURL *app) { // (read each time: NSBundle would remember)
    return [NSDictionary dictionaryWithContentsOfURL:[app URLByAppendingPathComponent:@"Contents/Info.plist"] error:nil];
}
static BOOL is(NSURL *app, NSString *version) {
    NSDictionary *i = about(app);
    return [i[@"CFBundleIdentifier"] isEqual:NSBundle.mainBundle.bundleIdentifier] && [i[@"CFBundleShortVersionString"] isEqual:version];
}

@implementation S88Updater {
    NSURLSession *web;
    NSTimer *day;
    NSURL *me, *folder, *fresh, *cache; // this app; the folder beside it with the new one in it; the new one; downloads
    dispatch_queue_t work;
}

- (instancetype)init {
    if (!(self = [super init])) return nil;
    me = NSBundle.mainBundle.bundleURL.URLByResolvingSymlinksInPath;
    _version = about(me)[@"CFBundleShortVersionString"] ?: @"0.0.0";
    _last = [S88Defaults() objectForKey:@"updateLast"];
    work = dispatch_queue_create("stellate.update", dispatch_queue_attr_make_with_qos_class(DISPATCH_QUEUE_SERIAL, QOS_CLASS_UTILITY, 0));
    cache = [[NSFileManager.defaultManager URLForDirectory:NSCachesDirectory inDomain:NSUserDomainMask appropriateForURL:nil create:YES error:nil]
        URLByAppendingPathComponent:[NSBundle.mainBundle.bundleIdentifier stringByAppendingString:@"/Update"] isDirectory:YES];
#if S88_APP_TEST
    if (env("S88_WORK_DIR")) cache = [NSURL fileURLWithPath:[env("S88_WORK_DIR") stringByAppendingString:@" update"] isDirectory:YES];
#endif
    return self;
}

- (BOOL)automatic { return [S88Defaults() objectForKey:@"updateAutomatic"] ? [S88Defaults() boolForKey:@"updateAutomatic"] : YES; }
- (void)setAutomatic:(BOOL)on {
    [S88Defaults() setBool:on forKey:@"updateAutomatic"];
    if (on) [self look:NO];
    [self now:_state];
}

- (void)now:(S88UpdateState)state {
    _state = state;
    [NSNotificationCenter.defaultCenter postNotificationName:S88Changed object:self];
}
- (void)fail:(NSString *)why { _trouble = why; [self now:S88UpdateFailed]; }

- (void)begin {
    __weak S88Updater *u = self;
    day = [NSTimer scheduledTimerWithTimeInterval:24 * 3600 repeats:YES block:^(NSTimer *) { if (u.automatic) [u look:NO]; }];
    day.tolerance = 3600;
    NSTimeInterval soon = 15; // (the page and its sounds come first)
#if S88_APP_TEST
    if (!feed().length) return;
    soon = 0;
#endif
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, int64_t(soon * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{ if (u.automatic) [u look:NO]; });
}
- (void)check { [self look:YES]; }

- (void)look:(BOOL)asked {
    if (_state == S88UpdateChecking || _state == S88UpdateLoading || _state == S88UpdateReady) return;
    NSURLSessionConfiguration *c = NSURLSessionConfiguration.ephemeralSessionConfiguration;
    c.allowsExpensiveNetworkAccess = c.allowsConstrainedNetworkAccess = asked; // (by itself, never through a telephone)
    c.timeoutIntervalForResource = 3600;
    [web finishTasksAndInvalidate];
    web = [NSURLSession sessionWithConfiguration:c];
    NSMutableURLRequest *r = [NSMutableURLRequest requestWithURL:[NSURL URLWithString:feed()]];
    [r setValue:@"application/vnd.github+json" forHTTPHeaderField:@"Accept"];
    [self now:S88UpdateChecking];
    [[web dataTaskWithRequest:r completionHandler:^(NSData *d, NSURLResponse *a, NSError *e) {
        dispatch_async(dispatch_get_main_queue(), ^{ [self heard:d answer:a error:e]; });
    }] resume];
}

static BOOL went(NSURLResponse *a) { return ![a isKindOfClass:NSHTTPURLResponse.class] || ((NSHTTPURLResponse *)a).statusCode == 200; }

- (void)heard:(NSData *)d answer:(NSURLResponse *)a error:(NSError *)e {
    if (e || !went(a)) { [self fail:e ? e.localizedDescription : @"GitHub did not answer. Try again later."]; return; }
    _last = NSDate.date;
    [S88Defaults() setObject:_last forKey:@"updateLast"];
    NSDictionary *to = newest(d, _version);
    _newer = to[@"version"];
    _trouble = nil;
    if (!to) { [self now:S88UpdateIdle]; return; }
    NSFileManager *disk = NSFileManager.defaultManager;
    // (an app that is opened where it was downloaded runs from a place that only the system can change)
    if ([me.path containsString:@"/AppTranslocation/"] || ![disk isWritableFileAtPath:me.path] || ![disk isWritableFileAtPath:me.path.stringByDeletingLastPathComponent]) {
        _trouble = @"Stellate cannot replace itself where it is. Move it to the Applications folder, or get the new version from GitHub.";
        [self now:S88UpdateByHand];
        return;
    }
    [self now:S88UpdateLoading];
    NSURL *file = [cache URLByAppendingPathComponent:[to[@"digest"] stringByAppendingPathExtension:@"zip"]];
    dispatch_async(work, ^{
        for (NSURL *old in [disk contentsOfDirectoryAtURL:self->cache includingPropertiesForKeys:nil options:0 error:nil])
            if (![old.lastPathComponent isEqual:file.lastPathComponent]) [disk removeItemAtURL:old error:nil];
        [disk createDirectoryAtURL:self->cache withIntermediateDirectories:YES attributes:nil error:nil];
        if ([sha256(file) isEqual:to[@"digest"]]) { [self open:file to:to]; return; } // (it came the last time)
        [[self->web downloadTaskWithURL:[NSURL URLWithString:to[@"url"]] completionHandler:^(NSURL *at, NSURLResponse *a, NSError *e) {
            [disk removeItemAtURL:file error:nil];
            NSError *bad = e;
            if (!bad && !went(a)) bad = trouble(@"GitHub did not give the new version. Try again later.");
            if (!bad) [disk moveItemAtURL:at toURL:file error:&bad];
            dispatch_async(self->work, ^{
                if (bad) { [self done:bad]; return; }
                NSNumber *size = [disk attributesOfItemAtPath:file.path error:nil][NSFileSize];
                if (![size isEqual:to[@"size"]] || ![sha256(file) isEqual:to[@"digest"]]) {
                    [disk removeItemAtURL:file error:nil];
                    [self done:trouble(@"The new version did not arrive whole. Nothing was changed.")];
                    return;
                }
                [self open:file to:to];
            });
        }] resume];
    });
}

/// On the work queue: takes the app out of FILE, beside this one, and looks at it.
- (void)open:(NSURL *)file to:(NSDictionary *)to {
    NSFileManager *disk = NSFileManager.defaultManager;
    NSError *e = nil;
    if (folder) [disk removeItemAtURL:folder error:nil];
    folder = [disk URLForDirectory:NSItemReplacementDirectory inDomain:NSUserDomainMask appropriateForURL:me create:YES error:&e]; // (on the same disk)
    if (!folder) { [self done:e]; return; }
    NSTask *t = [NSTask new];
    t.executableURL = [NSURL fileURLWithPath:@"/usr/bin/ditto"];
    t.arguments = @[ @"-x", @"-k", file.path, folder.path ];
    if ([t launchAndReturnError:&e]) [t waitUntilExit];
    NSURL *app = [folder URLByAppendingPathComponent:@"Stellate.app" isDirectory:YES];
    NSNumber *link = nil;
    [app getResourceValue:&link forKey:NSURLIsSymbolicLinkKey error:nil];
    NSString *system = about(app)[@"LSMinimumSystemVersion"];
    NSOperatingSystemVersion v = { [system componentsSeparatedByString:@"."].firstObject.integerValue, system.pathExtension.integerValue, 0 };
    if (e || t.terminationStatus || link.boolValue || !is(app, to[@"version"]) || !signedRight(app)) {
        [self drop];
        [self done:trouble(@"The new version is not signed as it should be. Nothing was changed.")];
    } else if (![NSProcessInfo.processInfo isOperatingSystemAtLeastVersion:v]) {
        [self drop];
        [self done:trouble([NSString stringWithFormat:@"Stellate %@ needs macOS %@.", to[@"version"], system])];
    } else {
        fresh = app;
        [self done:nil];
    }
}
- (void)drop {
    if (folder) [NSFileManager.defaultManager removeItemAtURL:folder error:nil];
    folder = fresh = nil;
}
- (void)done:(NSError *)e {
    dispatch_async(dispatch_get_main_queue(), ^{
        if (e) [self fail:e.localizedDescription];
        else [self now:S88UpdateReady];
    });
}

- (BOOL)place {
    if (_state != S88UpdateReady) return NO;
    // (time has passed: this app may have been moved or replaced, and the new one is looked at again)
    BOOL ok = is(me, _version) && is(fresh, _newer) && signedRight(fresh);
    if (ok && renamex_np(fresh.fileSystemRepresentation, me.fileSystemRepresentation, RENAME_SWAP) != 0) {
        NSLog(@"Stellate: the new version could not be put in place (%s)", strerror(errno));
        ok = NO;
    }
    [self drop]; // (this app is in there now, and goes with it)
    if (ok) {
        [NSFileManager.defaultManager removeItemAtURL:cache error:nil];
        LSRegisterURL((__bridge CFURLRef)me, true);
    }
    _state = S88UpdateIdle;
    return ok;
}

- (void)reopen {
    NSMutableArray *how = [NSMutableArray array];
#if S88_APP_TEST
    NSDictionary *env = NSProcessInfo.processInfo.environment; // (the next one is the test's too)
    for (NSString *k in env) if ([k hasPrefix:@"S88_"]) [how addObjectsFromArray:@[ @"--env", [NSString stringWithFormat:@"%@=%@", k, env[k]] ]];
#endif
    NSTask *t = [NSTask new];
    t.executableURL = [NSURL fileURLWithPath:@"/bin/sh"];
    t.arguments = [@[ @"-c", @"while kill -0 \"$0\" 2>/dev/null; do sleep 0.1; done; exec /usr/bin/open \"$@\"",
                      [NSString stringWithFormat:@"%d", NSProcessInfo.processInfo.processIdentifier] ]
        arrayByAddingObjectsFromArray:[how arrayByAddingObject:me.path]];
    [t launchAndReturnError:nil];
}
- (void)openPage { [NSWorkspace.sharedWorkspace openURL:[NSURL URLWithString:@S88_REPO]]; }
@end
