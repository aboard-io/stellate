#include "generated_entrypoints.hxx"
#include "detail/auv2/process.h"
#include "detail/ara/araaudiounit.h"
#include <set>
#include <limits>
#include <cassert>
#include <cstring>
#include <algorithm>
#include <cmath>
#include <mutex>
#include <Block.h>
#include <dispatch/dispatch.h>
#include <dlfcn.h>

extern bool fillAudioUnitCocoaView(AudioUnitCocoaViewInfo *viewInfo, std::shared_ptr<Clap::Plugin>);

namespace free_audio::auv2_wrapper
{

// Holds the library with plugins. Intentionally never destroyed: at process
// exit dyld finalizes the hosted .clap before this binary, so running
// clap_entry.deinit() from a static destructor reaches into a plugin whose
// own statics are already gone and aborts the host. AUv2 has no
// module-unload hook to release it from, so it is leaked and the OS reclaims
// it. See the same note in wrapasvst3_entry.cpp.
Clap::Library &_library = *new Clap::Library();

#if 0
--- 8< ---
struct ClapHostExtensions
{
  static inline WrapAsAUV2* self(const clap_host_t* host)
  {
    return static_cast<WrapAsAUV2*>(host->host_data);
  }
  static void mark_dirty(const clap_host_t* host)
  {
    self(host)->mark_dirty();
  }
  const clap_host_state_t _state = {mark_dirty};
};
#endif

void pffffrzz()
{
  auto pid = getpid();

  char buf[200];
  snprintf(buf, sizeof(buf), "process %d", pid);
  SInt32 nRes = 0;
  CFUserNotificationRef pDlg = NULL;
  CFStringRef b = CFStringCreateWithCString(NULL, buf, kCFStringEncodingASCII);
  const void *keys[] = {kCFUserNotificationAlertHeaderKey, kCFUserNotificationAlertMessageKey};
  const void *vals[] = {CFSTR("Test Foundation Message Box"), b};

  CFDictionaryRef dict =
      CFDictionaryCreate(0, keys, vals, sizeof(keys) / sizeof(*keys), &kCFTypeDictionaryKeyCallBacks,
                         &kCFTypeDictionaryValueCallBacks);

  pDlg =
      CFUserNotificationCreate(kCFAllocatorDefault, 0, kCFUserNotificationPlainAlertLevel, &nRes, dict);

  (void)pDlg;
  CFRelease(b);
  usleep(20000000);
}

bool WrapAsAUV2::initializeClapDesc()
{
  LOGINFO("[clap-wrapper] auv2: id={} index: {}", _clapid, _idx);

  if (!_library.hasEntryPoint())
  {
    if (_clapname.empty())
    {
      std::cout << "[ERROR] _clapname (" << _clapname << ") empty and no internal entry point"
                << std::endl;
    }

    auto csp = Clap::getValidCLAPSearchPaths();
    auto it = std::find_if(csp.begin(), csp.end(),
                           [this](const auto &cs)
                           {
                             auto fp = cs / (_clapname + ".clap");
                             return fs::is_directory(fp) && _library.load(fp);
                           });

    if (it != csp.end())
    {
      std::cout << "[clap-wrapper] auv2 loaded clap from " << it->u8string() << std::endl;
    }
    else
    {
      std::cout << "[ERROR] cannot load clap" << std::endl;
      return false;
    }
  }

  if (_clapid.empty())
  {
    if (_idx < 0 || _idx >= (int)_library.plugins.size())
    {
      std::cout << "[ERROR] cannot load by index" << std::endl;
      return false;
    }
    _desc = _library.plugins[_idx];
  }
  else
  {
    for (auto *d : _library.plugins)
    {
      if (strcmp(d->id, _clapid.c_str()) == 0)
      {
        _desc = d;
      }
    }
  }

  if (!_desc)
  {
    std::cout << "[ERROR] cannot determine plugin description" << std::endl;
    return false;
  }
  return true;
}

////////////////////////////////////////////////////////////////////////////////
// Which of the four AU types the host instantiated us as. The generated entry
// point used to carry this, decided from the type string the build helper wrote
// into the Info.plist -- which had two problems. It knew only three of the four
// types, so an `aumf` silently became an instrument; and one entry point may now
// answer to more than one type, so there is no single build-time answer to bake.
// The component description is the host's own statement and is always right.
////////////////////////////////////////////////////////////////////////////////

AUV2_Type auv2TypeFromComponentType(OSType const componentType)
{
  switch (componentType)
  {
    case kAudioUnitType_Effect:
      return AUV2_Type::aufx_effect;
    case kAudioUnitType_MusicDevice:
      return AUV2_Type::aumu_musicdevice;
    case kAudioUnitType_MIDIProcessor:
      return AUV2_Type::aumi_noteeffect;
    case kAudioUnitType_MusicEffect:
      return AUV2_Type::aumf_musiceffect;
    default:
      return AUV2_Type::unknown;
  }
}

// The SDK's AP_Close goes straight through PreDestructor to free(self).
// Interpose before that point: once destruction starts it is already too late
// to protect a virtual call in progress. Use the same layout as AUInstance().
static WrapAsAUV2 &unitAt(void *self)
{
  auto *instance = static_cast<ausdk::AudioComponentPlugInInstance *>(self);
  return *reinterpret_cast<WrapAsAUV2 *>(&instance->mInstanceStorage);
}

// A last release in a CLAP host call must return through the plugin first.
// Scope this to the calling thread and unit, including reentrant listeners.
struct HostCall
{
  static inline thread_local WrapAsAUV2 *current = nullptr;
  WrapAsAUV2 *previous;
  explicit HostCall(WrapAsAUV2 *unit) : previous(std::exchange(current, unit)) {}
  ~HostCall() { current = previous; }
};

OSStatus WrapAsAUV2::openUnit(void *self, AudioComponentInstance instance)
{
  OSStatus result = ausdk::ComponentBase::AP_Open(self, instance);
  if (result) return result;
  try
  {
    auto &unit = unitAt(self);
    std::shared_ptr<void> owner(self, [](void *storage)
    {
      auto &au = unitAt(storage);
      auto destroy = [](void *p) { ausdk::ComponentBase::AP_Close(p); };
      if (HostCall::current == &au || (au._uiIsOpened && !auv2shared_mm_is_main_thread()))
      {
        // The host can unload its component before the queued close runs.
        // Keep one loader reference only if we actually need deferred teardown.
        static const auto image = []
        {
          Dl_info info{};
          return dladdr(reinterpret_cast<const void *>(&unitAt), &info)
                     ? dlopen(info.dli_fname, RTLD_NOLOAD | RTLD_LAZY | RTLD_LOCAL) : nullptr;
        }();
        (void)image;
        dispatch_async_f(dispatch_get_main_queue(), storage, destroy);
      }
      else
        destroy(storage);
    });
    const std::lock_guard entry(*unit._mainThreadMutex);
    {
      const std::lock_guard tree(unit._paramTreeMutex);
      for (auto id : unit._orderedParameterList) unit._hostWrites.try_emplace(id);
    }
    // lock() pins before waiting on the entry mutex. Publish the immutable
    // weak pointer separately so even an early CLAP callback can do that.
    unit._mainThreadMutex->lifetime = owner;
    unit._mainThreadMutex->published = true;
    os::attach(&unit, owner);
    unit._owner = std::move(owner);
  }
  AUSDK_Catch(result)
  return result;
}

OSStatus WrapAsAUV2::closeUnit(void *self)
{
  auto &unit = unitAt(self);
  unit._mainThreadMutex->closed = true;
  auto owner = std::move(unit._owner);
  return noErr;
}

void WrapAsAUV2::EntryMutex::lock()
{
  auto pin = published ? lifetime.lock() : nullptr;
  AUMutex::lock();
  if (++depth == 1) active = std::move(pin);
}

bool WrapAsAUV2::EntryMutex::try_lock() noexcept
{
  auto pin = published ? lifetime.lock() : nullptr;
  if (!AUMutex::try_lock()) return false;
  if (++depth == 1) active = std::move(pin);
  return true;
}

void WrapAsAUV2::EntryMutex::unlock() noexcept
{
  if (--depth)
  {
    AUMutex::unlock();
    return;
  }

  // A batch belongs to this call, even if another thread enters immediately
  // or a listener re-enters. Never hold a delivery lock across a call out.
  auto pin = std::move(active);
  auto batch = std::move(pending);
  AUMutex::unlock();
  for (const auto &item : batch)
  {
    if (closed) break;
    if (item.event.mEventType == kAudioUnitEvent_PropertyChange)
    {
      const auto &p = item.event.mArgument.mProperty;
      for (const auto &listener : item.listeners)
      {
        if (closed) return;
        if (!listener->live) continue;
        try
        {
          listener->listenerProc(listener->listenerRefCon, p.mAudioUnit, p.mPropertyID,
                                 p.mScope, p.mElement);
        }
        catch (...) {}  // No host exception may escape the SDK guard destructor.
      }
    }
    else if (!item.writes || item.writes->load() == item.version)
    {
      try { AUEventListenerNotify(nullptr, nullptr, &item.event); }
      catch (...) {}
    }
  }
}

OSStatus WrapAsAUV2::AddPropertyListener(AudioUnitPropertyID id, AudioUnitPropertyListenerProc proc,
                                         void *refCon)
{
  _listeners.push_back(std::make_shared<Registration>(PropertyListener{id, proc, refCon}));
  return noErr;
}

OSStatus WrapAsAUV2::RemovePropertyListener(AudioUnitPropertyID id, AudioUnitPropertyListenerProc proc,
                                            void *refCon, bool specified)
{
  std::erase_if(_listeners, [&](const auto &listener)
  {
    if (listener->propertyID != id || listener->listenerProc != proc ||
        (specified && listener->listenerRefCon != refCon)) return false;
    listener->live = false;
    return true;
  });
  return noErr;
}

void WrapAsAUV2::PropertyChanged(AudioUnitPropertyID id, AudioUnitScope scope,
                                 AudioUnitElement element)
{
  // LastRenderError can come from DoRender without an SDK entry guard.
  // Do not allocate, take a mutex or call a listener on the audio thread.
  if (id == kAudioUnitProperty_LastRenderError)
  {
    _renderErrorChanged = true;
    return;
  }

  queueProperty(id, scope, element);
}

void WrapAsAUV2::queueProperty(AudioUnitPropertyID id, AudioUnitScope scope, AudioUnitElement element)
{
  // AUv2 property listeners are synchronous on the changing thread. This
  // includes SDK stream/bus/format and other setters, PresentPreset,
  // BypassEffect, ParameterList/Info, ClassInfo and activation latency.
  // The recursive guard also covers CLAP main-thread calls outside dispatch.
  // FactoryPresets (crawler), plugin dirty state, render bypass/tail/error
  // and editor automation instead enter here from main-thread idle.
  const std::lock_guard guard(*_mainThreadMutex);
  if (_mainThreadMutex->closed) return;
  Notification item;
  item.event.mEventType = kAudioUnitEvent_PropertyChange;
  item.event.mArgument.mProperty = {GetComponentInstance(), id, scope, element};
  for (const auto &listener : _listeners)
    if (listener->propertyID == id) item.listeners.push_back(listener);
  if (!item.listeners.empty()) _mainThreadMutex->pending.push_back(std::move(item));
}

void WrapAsAUV2::queueParameter(AudioUnitEventType type, AudioUnitParameterID id, bool rescan)
{
  // Rescan values belong to the load that caused them. Gesture events
  // already arrive in order from the audio -> idle queue. Only a rescan
  // can be superseded by a host write while earlier listeners run.
  Notification item;
  item.event.mEventType = type;
  item.event.mArgument.mParameter = {GetComponentInstance(), id, kAudioUnitScope_Global, 0};
  if (rescan)
  {
    auto it = _hostWrites.find(id);
    if (it != _hostWrites.end())
    {
      item.writes = &it->second;
      item.version = item.writes->load();
    }
  }
  _mainThreadMutex->pending.push_back(std::move(item));
}

WrapAsAUV2::WrapAsAUV2(const std::string &clapname, const std::string &clapid, int idx,
                       AudioComponentInstance ci)
  : Base{ci, 0, 0}  // these elements are set correctly in ::PostConstructor
  , Clap::IHost()
  , Clap::IAutomation()
  , os::IPlugObject()
  , _autype(auv2TypeFromComponentType(GetComponentDescription().componentType))
  , _clapname{clapname}
  , _clapid{clapid}
  , _idx{idx}
{
  _uiIsOpened = false;
  // Fail the AudioComponent open before the SDK publishes an unusable unit.
  ausdk::ThrowExceptionIf(!initializeClapDesc(), kAudioUnitErr_FailedInitialization);

  // pffffrzz();  // <- enable this to have a hook to attach a debugger
  _underlying_hostname = os::getHostAppName();
  _plugin = Clap::Plugin::createInstance(_library._pluginFactory, _desc->id, this);
  ausdk::ThrowExceptionIf(!_plugin || !_plugin->initialize(), kAudioUnitErr_FailedInitialization);
  std::cout << "[clap-wrapper] auv2: Initialized '" << _desc->id << "' / '" << _desc->name << "' / '"
            << _desc->version << "'" << std::endl;

  _instrument = static_cast<const InstrumentAU *>(
      _plugin->_plugin->get_extension(_plugin->_plugin, InstrumentAU::id));

  // Logic may initialize an AU on a worker while its editor and idle timer run.
  // The SDK holds this lock across its complete non-realtime dispatch, including
  // changes to AUBase::IsInitialized() before and after the virtual callbacks.
  SetMutex(_mainThreadMutex.get());
}

WrapAsAUV2::~WrapAsAUV2()
{
  os::detach(this);
  const auto destroyOpenUI = [this]
  {
    if (_uiIsOpened && _uiconn._canary)
    {
      *_uiconn._canary = 0;       // notify the view
      _uiconn._canary = nullptr;  // disable the canary reference

      // close destroy the gui ourselves
      _plugin->_ext._gui->destroy(_plugin->_plugin);
      _uiconn._window = nullptr;
      _uiIsOpened = false;
    }
  };
  std::unique_lock<ausdk::AUMutex> mainThreadGuard(*_mainThreadMutex);
  // The index outlives this instance (it is cached per module) and its crawl
  // thread holds our callback, so it has to be dropped before anything else.
  if (_presetIndex && _presetIndexToken)
  {
    _presetIndex->removeCompletionListener(_presetIndexToken);
    _presetIndexToken = 0;
  }
  _presetIndex.reset();
  for (auto name : _presetNameStrings) CFRelease(name);
  _presetNameStrings.clear();

#if AUSDK_MIDI2_AVAILABLE
  if (auto blk = _midioutput_hosteventlistblock.exchange(nullptr)) Block_release(blk);
  for (auto blk : _retiredEventListBlocks) Block_release(blk);
  _retiredEventListBlocks.clear();
#endif
  if (_plugin)
  {
    destroyOpenUI();

    mainThreadGuard.unlock();
    _plugin->terminate();
    _plugin.reset();
  }
  // AUBase must not retain a pointer to a member-owned lock during base destruction.
  SetMutex(nullptr);
}

// the very very reduced state machine
// this is where AUv2 transitions to render-ready
OSStatus WrapAsAUV2::Initialize()
{
  if (!_desc) return 2;

  // first need to initialize the base to create
  // all elements needed
  auto res = Base::Initialize();
  if (res != noErr) return res;

  // activating the plugin in AU can happen in the Audio Thread (Logic Pro)
  // CLAP does not want it, therefore the wrapper insists on being in the
  // main thread
  auto guarantee_mainthread = _plugin->AlwaysMainThread();
  if (!activateCLAP())
  {
    // A rejected configuration or lifecycle call leaves the CLAP deactivated.
    // Report the failure so the host does not render an unavailable processor.
    return kAudioUnitErr_FailedInitialization;
  }

#if 0
  // get our current numChannels for input and output
  const auto auNumInputs = static_cast<SInt16>(Input(0).GetStreamFormat().mChannelsPerFrame);
  const auto auNumOutputs = static_cast<SInt16>(Output(0).GetStreamFormat().mChannelsPerFrame);

  // does the unit publish specific information about channel configurations?
  const AUChannelInfo* auChannelConfigs = nullptr;
  const UInt32 numIOconfigs = SupportedNumChannels(&auChannelConfigs);

  if ((numIOconfigs > 0) && (auChannelConfigs != nullptr)) {
    bool foundMatch = false;
    for (UInt32 i = 0; (i < numIOconfigs) && !foundMatch; ++i) {
      const SInt16 configNumInputs = auChannelConfigs[i].inChannels;   // NOLINT
      const SInt16 configNumOutputs = auChannelConfigs[i].outChannels; // NOLINT
      if ((configNumInputs < 0) && (configNumOutputs < 0)) {
        // unit accepts any number of channels on input and output
        if (((configNumInputs == -1) && (configNumOutputs == -2)) ||
          ((configNumInputs == -2) &&
            (configNumOutputs == -1))) { // NOLINT repeated branch below
          foundMatch = true;
          // unit accepts any number of channels on input and output IFF they are the same
          // number on both scopes
        } else if (((configNumInputs == -1) && (configNumOutputs == -1)) &&
               (auNumInputs == auNumOutputs)) {
          foundMatch = true;
          // unit has specified a particular number of channels on both scopes
        } else {
          continue;
        }
      } else {
        // the -1 case on either scope is saying that the unit doesn't care about the
        // number of channels on that scope
        const bool inputMatch = (auNumInputs == configNumInputs) || (configNumInputs == -1);
        const bool outputMatch =
          (auNumOutputs == configNumOutputs) || (configNumOutputs == -1);
        if (inputMatch && outputMatch) {
          foundMatch = true;
        }
      }
    }
    if (!foundMatch) {
      return kAudioUnitErr_FormatNotSupported;
    }
  } else {
    // there is no specifically published channel info
    // so for those kinds of effects, the assumption is that the channels (whatever their
    // number) should match on both scopes
    if ((auNumOutputs != auNumInputs) || (auNumOutputs == 0)) {
      return kAudioUnitErr_FormatNotSupported;
    }
  }
#endif
#if 0
  MaintainKernels();

  mMainOutput = &Output(0);
  mMainInput = &Input(0);

  const AudioStreamBasicDescription format = GetStreamFormat(kAudioUnitScope_Output, 0);
  mBytesPerFrame = format.mBytesPerFrame;

  return noErr;
#endif

  return noErr;
}

void WrapAsAUV2::setupWrapperSpecifics(const clap_plugin_t *plugin)
{
  // TODO: if there are AUv2 specific extensions, they can be retrieved here
  // _auv2_specifics = (clap_plugin_as_auv2_t*)plugin->get_extension(plugin, CLAP_PLUGIN_AS_AUV2);
  setupPresets();
}

// ----------------------------------------------------------------------------
// clap.preset-load, published to the host as AU factory presets
// ----------------------------------------------------------------------------
void WrapAsAUV2::setupPresets()
{
  // Nothing to offer if the plugin cannot load a preset it is handed back.
  if (!_plugin || !_plugin->supportsPresetLoad()) return;

  // _desc->id, not _clapid: this wrapper can be built to select its plugin by
  // index instead of by id, and then _clapid is empty. An empty id here is not
  // harmless - it is the value the index matches add_plugin_id() against, so
  // every preset that names its plugin would be filtered out and the list
  // would come back empty.
  const char *pluginId = _desc && _desc->id ? _desc->id : _clapid.c_str();
  _presetIndex = Clap::PresetIndex::forPlugin(&_library, pluginId);
  if (!_presetIndex) return;  // the plugin has no preset-discovery factory

  _presetIndexToken = _presetIndex->addCompletionListener(
      [this]()
      {
        // Crawl thread: only a flag. onIdle() tells the host.
        _presetListChanged.store(true);
      });
}

void WrapAsAUV2::rebuildPresetCache() const
{
  std::lock_guard<std::mutex> lock(_presetCacheMutex);

  _presetCache.clear();
  if (!_presetIndex)
  {
    _presetCacheBuilt = true;
    return;
  }

  // Only a completed crawl is publishable, so stay empty until there is one:
  // the index sorts itself when the crawl finishes, so a host that read a
  // partial list - AU asks early - would show names against numbers that
  // resolve to other presets once the sort lands. The completion tick rebuilds
  // and notifies the host.
  if (!_presetIndex->isComplete()) return;
  _presetCacheBuilt = true;

  const auto presets = _presetIndex->presets();
  _presetCache.reserve(presets.size());
  for (size_t i = 0; i < presets.size(); ++i)
  {
    const auto name = presets[i].displayName();
    auto cfName = CFStringCreateWithCString(kCFAllocatorDefault, name.c_str(), kCFStringEncodingUTF8);
    if (!cfName) continue;
    _presetNameStrings.push_back(cfName);  // see the member's comment on lifetime

    AUPreset preset{};
    // The preset number IS the index in Clap::PresetIndex's ordering. A host
    // stores this number, which is why that ordering is deterministic.
    preset.presetNumber = static_cast<SInt32>(i);
    preset.presetName = cfName;
    _presetCache.push_back(preset);
  }
}

OSStatus WrapAsAUV2::GetPresets(CFArrayRef *outData) const
{
  if (!_presetIndex) return kAudioUnitErr_InvalidProperty;

  // AU asks for this once, synchronously, at load - and a host told
  // kAudioUnitErr_InvalidProperty concludes the unit has no factory presets
  // and is under no obligation to ever ask again. So wait briefly for the
  // crawl rather than answer "none" while it is still running: an embedded
  // container resolves in milliseconds, and a folder crawl that outlasts the
  // wait is still covered by the FactoryPresets notification onIdle() sends.
  _presetIndex->waitUntilComplete(1000);

  if (!_presetCacheBuilt) rebuildPresetCache();

  std::lock_guard<std::mutex> lock(_presetCacheMutex);
  if (_presetCache.empty()) return kAudioUnitErr_InvalidProperty;

  // A null outData is the host asking whether presets exist at all.
  if (outData == nullptr) return noErr;

  auto array =
      CFArrayCreateMutable(kCFAllocatorDefault, static_cast<CFIndex>(_presetCache.size()), nullptr);
  if (!array) return kAudio_MemFullError;
  for (const auto &preset : _presetCache) CFArrayAppendValue(array, &preset);

  *outData = static_cast<CFArrayRef>(array);  // the host releases it
  return noErr;
}

OSStatus WrapAsAUV2::NewFactoryPresetSet(const AUPreset &inNewFactoryPreset)
{
  if (!_presetIndex || !_plugin) return kAudioUnitErr_InvalidPropertyValue;
  if (inNewFactoryPreset.presetNumber < 0) return kAudioUnitErr_InvalidPropertyValue;

  Clap::PresetEntry entry;
  if (!_presetIndex->presetAt(static_cast<size_t>(inNewFactoryPreset.presetNumber), entry))
    return kAudioUnitErr_InvalidPropertyValue;

  auto guarantee_mainthread = _plugin->AlwaysMainThread();
  Loading loading(_load, Load::factory);
  if (!_plugin->loadPresetFromLocation(entry.locationKind,
                                       entry.location.empty() ? nullptr : entry.location.c_str(),
                                       entry.loadKey.empty() ? nullptr : entry.loadKey.c_str()))
    return kAudioUnitErr_InvalidPropertyValue;

  // Only now is it the current preset. Doing this before the load would leave
  // a host showing a preset the plugin refused.
  SetAFactoryPresetAsCurrent(inNewFactoryPreset);
  return noErr;
}

void WrapAsAUV2::preset_loaded(uint32_t locationKind, const char *location, const char *loadKey)
{
  const HostCall call(this);
  if (!_mainThreadMutex->published || _mainThreadMutex->closed) return;
  const std::lock_guard guard(*_mainThreadMutex);
  // DispatchSetProperty announces a successful factory selection once,
  // and RestoreState installs and announces its own custom preset.
  if (_load != Load::none) return;
  // The plugin loaded a preset itself.
  // Point the host's PresentPreset at the matching slot, if we indexed it.
  if (!_presetIndex) return;

  size_t index = 0;
  if (!_presetIndex->indexOf(locationKind, location, loadKey, index)) return;

  if (!_presetCacheBuilt) rebuildPresetCache();

  AUPreset preset{};
  {
    std::lock_guard<std::mutex> lock(_presetCacheMutex);
    if (index >= _presetCache.size()) return;
    preset = _presetCache[index];
  }

  SetAFactoryPresetAsCurrent(preset);
  PropertyChanged(kAudioUnitProperty_PresentPreset, kAudioUnitScope_Global, 0);
}

void WrapAsAUV2::preset_load_error(uint32_t /*locationKind*/, const char * /*location*/,
                                   const char * /*loadKey*/, int32_t /*osError*/, const char *msg)
{
  // AU has no channel for this either; the plugin has been told and owns the
  // user-facing message.
  LOGINFO("[clap-wrapper] preset load failed: {}", msg ? msg : "(no message)");
}

void WrapAsAUV2::setupAudioBusses(const clap_plugin_t *plugin,
                                  const clap_plugin_audio_ports_t *audioports)
{
  auto numAudioInputs = audioports->count(plugin, true);
  auto numAudioOutputs = audioports->count(plugin, false);

  LOGINFO("[clap-wrapper] Setup Busses: audio in: {}, out: {}", (int)numAudioInputs,
          (int)numAudioOutputs);

  ausdk::AUBase::GetScope(kAudioUnitScope_Input).Initialize(this, kAudioUnitScope_Input, numAudioInputs);

  for (decltype(numAudioInputs) i = 0; i < numAudioInputs; ++i)
  {
    clap_audio_port_info_t info;
    if (audioports->get(plugin, i, true, &info))
    {
      addAudioBusFrom(i, &info, true);
    }
  }

  ausdk::AUBase::GetScope(kAudioUnitScope_Output)
      .Initialize(this, kAudioUnitScope_Output, numAudioOutputs);

  for (decltype(numAudioOutputs) i = 0; i < numAudioOutputs; ++i)
  {
    clap_audio_port_info_t info;
    if (audioports->get(plugin, i, false, &info))
    {
      addAudioBusFrom(i, &info, false);
    }
  }

  ausdk::AUBase::ReallocateBuffers();

}  // called from initialize() to allow the setup of audio ports

void WrapAsAUV2::setupMIDIBusses(const clap_plugin_t *plugin, const clap_plugin_note_ports_t *noteports)
{
  // TODO: figure out if MIDI is is preferred as CLAP or Notes
  if (!noteports) return;
  auto numMIDIInPorts = noteports->count(plugin, true);
  auto numMIDIOutPorts = noteports->count(plugin, false);

  // fprintf(stderr, "\tMIDI in: %d, out: %d\n", (int)numMIDIInPorts, (int)numMIDIOutPorts);
  /*
  std::vector<clap_note_port_info_t> inputs;
  std::vector<clap_note_port_info_t> outputs;

  inputs.resize(numMIDIInPorts);
  outputs.resize(numMIDIOutPorts);
*/
  _midi_wants_midi_input = (numMIDIInPorts > 0);
  // in AU we don't have different MIDI INs, therefore we just use one
  if (numMIDIInPorts > 0)
  {
    clap_note_port_info_t info;
    if (noteports->get(plugin, 0, true, &info))
    {
      _midi_preferred_dialect = info.preferred_dialect;
      _midi_supported_dialects = info.supported_dialects;
      _midi_understands_midi2 = (info.supported_dialects & CLAP_NOTE_DIALECT_MIDI2);
    }
  }
  if (numMIDIOutPorts > 0)
  {
    for (decltype(numMIDIOutPorts) i = 0; i < numMIDIOutPorts; ++i)
    {
      clap_note_port_info_t info;
      if (noteports->get(plugin, i, false, &info))
      {
        _midi_outports.emplace_back(std::make_unique<MIDIOutput>(_midi_outports.size(), info));
      }
    }
  }
}

void WrapAsAUV2::setupParameters(const clap_plugin_t *plugin, const clap_plugin_params_t *params)
{
  auto guarantee_mainthread = _plugin->AlwaysMainThread();
  // creating parameters.

  // Held for the whole rebuild, so that a host reading kAudioUnitProperty_ParameterInfo
  // on its own thread sees the tree either before or after this, never during.
  std::lock_guard<std::mutex> guard(_paramTreeMutex);

  // _clumps is not cleared here, and cannot be -- see the note on the class.
  _orderedParameterList.clear();
  _paramOrderingProvided = false;
  _bypassParamID = CLAP_INVALID_ID;
  auto *p = _plugin->_ext._params;
  if (p)
  {
    uint32_t numparams = p->count(_plugin->_plugin);

    // If the plugin provides a custom AUv2 param ordering, build an indirection array.
    // order[i] is the CLAP param index to use for AUv2 position i.
    std::vector<size_t> orderingStorage;
    const size_t *ordering = nullptr;
    auto *paramOrdering = _plugin->_ext._auv2_param_ordering;
    if (paramOrdering)
    {
      // Pre-fill with an out-of-range sentinel so we can detect untouched slots.
      orderingStorage.assign(numparams, std::numeric_limits<size_t>::max());
      if (paramOrdering->get_param_order(_plugin->_plugin, orderingStorage.data(), numparams))
      {
        // Sanity-check: every index 0..numparams-1 must appear exactly once.
        std::set<size_t> seen;
        bool orderingValid = true;
        for (size_t i = 0; i < numparams; ++i)
        {
          size_t idx = orderingStorage[i];
          if (idx >= numparams)
          {
            std::cout << "CLAP_PLUGIN_AUV2_PARAM_ORDERING: index " << idx << " at position " << i
                      << " is out of range [0, " << numparams << ")" << std::endl;
            orderingValid = false;
          }
          else if (!seen.insert(idx).second)
          {
            std::cout << "CLAP_PLUGIN_AUV2_PARAM_ORDERING: index " << idx << " appears more than once"
                      << std::endl;
            orderingValid = false;
          }
        }
        // Check for any indices that were never used (implies a duplicate stole their slot).
        for (size_t i = 0; i < numparams; ++i)
        {
          if (seen.find(i) == seen.end())
          {
            std::cout << "CLAP_PLUGIN_AUV2_PARAM_ORDERING: index " << i << " was never provided"
                      << std::endl;
            orderingValid = false;
          }
        }
        assert(orderingValid);
        if (orderingValid)
        {
          ordering = orderingStorage.data();
          _paramOrderingProvided = true;
        }
      }
    }

    clap_param_info_t paraminfo;
    for (uint32_t i = 0; i < numparams; ++i)
    {
      uint32_t clapIndex = ordering ? static_cast<uint32_t>(ordering[i]) : i;
      if (p->get_info(_plugin->_plugin, clapIndex, &paraminfo))
      {
        double result;
        if (p->get_value(_plugin->_plugin, paraminfo.id, &result))
        {
          // If the parametre is already created, just restate its info
          auto piter = _parametertree.find(paraminfo.id);
          if (piter == _parametertree.end())
          {
            // AUElement values are atomic, but inserting into its map while
            // render can be reading would invalidate the realtime lookup.
            if (IsInitialized()) continue;
            // creating the mapping object and insert it into the tree
            // this will also create Clumps if necessary
            _parametertree[paraminfo.id] =
                std::make_unique<Clap::AUv2::Parameter>(_plugin->_plugin, p, paraminfo);
          }
          else
          {
            piter->second->updateInfo(_plugin->_plugin, p, paraminfo);
          }
          // Assign the clump id here rather than leaving it to GetParameterInfo,
          // so that the ids follow parameter order and are settled before the
          // host is told there is anything to read.
          if (paraminfo.module[0] != 0)
          {
            _clumps.addClump(paraminfo.module);
          }
          if (paraminfo.flags & CLAP_PARAM_IS_BYPASS)
          {
            _bypassParamID = paraminfo.id;
            _isBypassed = (result >= 0.5 * (paraminfo.min_value + paraminfo.max_value));
          }
          Globals()->SetParameter(paraminfo.id, result);
          _orderedParameterList.push_back(static_cast<AudioUnitParameterID>(paraminfo.id));
        }
      }
    }
  }
}

OSStatus WrapAsAUV2::GetParameterList(AudioUnitScope inScope, AudioUnitParameterID *outParameterList,
                                      UInt32 &outNumParameters)
{
  std::lock_guard guard(_paramTreeMutex);
  if (inScope != kAudioUnitScope_Global || !_paramOrderingProvided)
  {
    return AUBase::GetParameterList(inScope, outParameterList, outNumParameters);
  }

  outNumParameters = static_cast<UInt32>(_orderedParameterList.size());
  if (outParameterList)
  {
    for (UInt32 i = 0; i < outNumParameters; ++i) outParameterList[i] = _orderedParameterList[i];
  }
  return noErr;
}

void WrapAsAUV2::param_rescan(clap_param_rescan_flags flags)
{
  const HostCall call(this);
  // init() can call back before _plugin is assigned. Initial parameter
  // setup runs during open, before we publish the unit.
  if (!_mainThreadMutex->published || _mainThreadMutex->closed) return;
  // A CLAP UI/timer callback may have no surrounding SDK guard. Serialize
  // the entire rebuild with both passes of DispatchGetProperty.
  const std::lock_guard entry(*_mainThreadMutex);
  const bool wasBypassed = _isBypassed;

  // Re-call setup parameters which will just reset info if the param exists
  setupParameters(_plugin->_plugin, _plugin->_ext._params);

  if (flags & (CLAP_PARAM_RESCAN_ALL | CLAP_PARAM_RESCAN_INFO | CLAP_PARAM_RESCAN_TEXT))
  {
    PropertyChanged(kAudioUnitProperty_ParameterList, kAudioUnitScope_Global, 0);
    PropertyChanged(kAudioUnitProperty_ParameterInfo, kAudioUnitScope_Global, 0);
    // A project restore does not dirty the session. During a gesture
    // defer only the dirty indication, never the actual parameter news.
    if (_load != Load::restore)
    {
      if (_openGestures.load()) _heldClassInfo = true;
      else PropertyChanged(kAudioUnitProperty_ClassInfo, kAudioUnitScope_Global, 0);
    }
  }
  else
  {
    std::lock_guard guard(_paramTreeMutex);
    for (auto id : _orderedParameterList)
      queueParameter(kAudioUnitEvent_ParameterValueChange, id, true);
  }
  if (_isBypassed != wasBypassed)
    PropertyChanged(kAudioUnitProperty_BypassEffect, kAudioUnitScope_Global, 0);
}

// outParameterList may be a null pointer
OSStatus WrapAsAUV2::GetParameterInfo(AudioUnitScope inScope, AudioUnitParameterID inParameterID,
                                      AudioUnitParameterInfo &outParameterInfo)
{
  // const uint64_t stdflag = kAudioUnitParameterFlag_IsReadable | kAudioUnitParameterFlag_IsWritable;
  if (inScope == kAudioUnitScope_Global)
  {
    // A host may ask from any thread while setupParameters() is rebuilding the
    // tree on the main one -- the CFRetain below used to race the CFRelease in
    // Parameter::updateInfo().
    std::lock_guard<std::mutex> guard(_paramTreeMutex);
    auto pi = _parametertree.find(inParameterID);
    if (pi != _parametertree.end())
    {
      auto f = pi->second.get();
      const auto &info = f->info();

      outParameterInfo.flags = f->AudioUnitFlags();
      outParameterInfo.unit = f->AudioUnitUnit();

      // according to the documentation, the name field should be zeroed. In fact, AULab does display anything then.
      // strcpy(outParameterInfo.name, info.name);
      memset(outParameterInfo.name, 0, sizeof(outParameterInfo.name));

      CFRetain(f->CFString());
      outParameterInfo.cfNameString = f->CFString();
      outParameterInfo.minValue = info.min_value;
      outParameterInfo.maxValue = info.max_value;
      outParameterInfo.defaultValue = info.default_value;

      // adding the clump information
      if (info.module[0] != 0)
      {
        outParameterInfo.flags |= kAudioUnitParameterFlag_HasClump;
        outParameterInfo.clumpID = _clumps.addClump(info.module);
      }
      return noErr;
    }
  }
  return AUBase::GetParameterInfo(inScope, inParameterID, outParameterInfo);
}

OSStatus WrapAsAUV2::GetParameter(AudioUnitParameterID id, AudioUnitScope scope,
                                  AudioUnitElement element, AudioUnitParameterValue &value)
{
  if (_instrument && scope == kAudioUnitScope_Global && !element)
  {
    double current = 0;
    if (!_instrument->get(_plugin->_plugin, id, &current))
      return kAudioUnitErr_InvalidParameter;
    value = static_cast<float>(current);
    return noErr;
  }
  return Base::GetParameter(id, scope, element, value);
}

OSStatus WrapAsAUV2::ScheduleParameter(const AudioUnitParameterEvent *events, UInt32 count)
{
  if (count && !events) return kAudio_ParamError;
  for (UInt32 i = 0; i < count; ++i)
  {
    const auto &e = events[i];
    Change c;
    if (auto status = Clap::AUv2::decode(e, c)) return status;
    AudioUnitParameterValue current;
    if (auto status = GetParameter(c.id, e.scope, e.element, current)) return status;
  }
  for (UInt32 i = 0; i < count; ++i)
  {
    Change c;
    Clap::AUv2::decode(events[i], c);
    if (!_changes.push(c)) return kAudioUnitErr_CannotDoInCurrentContext;
    if (auto it = _hostWrites.find(c.id); it != _hostWrites.end()) ++it->second;
    noteBypassParameterValue(c.id, c.value);
    _requestedFlush = true;
  }
  return noErr;
}

OSStatus WrapAsAUV2::SetParameter(AudioUnitParameterID inID, AudioUnitScope inScope,
                                  AudioUnitElement inElement, AudioUnitParameterValue inValue,
                                  UInt32 inBufferOffsetInFrames)
{
  if (inScope == kAudioUnitScope_Global)
  {
    if (inElement) return kAudioUnitErr_InvalidElement;
    AudioUnitParameterValue current;
    if (auto status = GetParameter(inID, inScope, 0, current)) return status;
    // Producers publish only plain values. Adapter ownership stays with
    // render, or with the control thread when the unit is stopped.
    if (_instrument && !inBufferOffsetInFrames)
    {
      if (!_instrument->set(_plugin->_plugin, inID, inValue)) return kAudioUnitErr_InvalidParameter;
    }
    else if (!_changes.push({inID, inValue, inBufferOffsetInFrames}))
      return kAudioUnitErr_CannotDoInCurrentContext;
    _requestedFlush = true;

    // A host writing the bypass *parameter* - an automation lane, a generic
    // view, a preset - has moved the bypass, and until now the property knew
    // nothing about it: GetProperty(kAudioUnitProperty_BypassEffect) went on
    // reporting the state before the write, and the host's own bypass button
    // with it. No recursion: SetBypassEffect() sets _isBypassed before it
    // calls this, so its own write is not a change and is not announced.
    if (auto it = _hostWrites.find(inID); it != _hostWrites.end()) ++it->second;
    noteBypassParameterValue(inID, inValue);
  }
  return AUBase::SetParameter(inID, inScope, inElement, inValue, inBufferOffsetInFrames);
}

void WrapAsAUV2::noteBypassParameterValue(clap_id id, double value)
{
  if (id != _bypassParamID || _bypassParamID == CLAP_INVALID_ID) return;

  // The midpoint, the same test setupParameters() uses. The info lookup is
  // skipped: this runs on the audio thread and the parameter tree is rebuilt
  // under a mutex on the main one. Every bypass parameter is a two-state
  // control and the wrapper already relies on min/max being its two states
  // (SetBypassEffect writes exactly those), so 0.5 of the declared range is
  // knowable without reading the tree - and 0.5 is that for the 0..1 range
  // every CLAP bypass has.
  const bool bypassed = value >= 0.5;
  if (bypassed == _isBypassed) return;

  _isBypassed = bypassed;
  _bypassChanged.store(true);
}

void WrapAsAUV2::SetBypassEffect(bool bypass)
{
  _isBypassed = bypass;
  if (_bypassParamID != CLAP_INVALID_ID)
  {
    // The CLAP bypass domain is always zero to one.
    SetParameter(_bypassParamID, kAudioUnitScope_Global, 0, bypass ? 1.f : 0.f, 0);
  }
}

// as vst3 does for kOffline and auv3 for renderingOffline; logic sets it around a bounce
void WrapAsAUV2::applyRenderMode()
{
  if (!_plugin || !_plugin->_ext._render) return;

  auto *render = _plugin->_ext._render;
  auto *plugin = _plugin->_plugin;

  // render.set is [main-thread], and a host sets the property from wherever it is
  auto guarantee_mainthread = _plugin->AlwaysMainThread();

  auto mode = _offlineRender ? CLAP_RENDER_OFFLINE : CLAP_RENDER_REALTIME;
  if (mode == CLAP_RENDER_OFFLINE && render->has_hard_realtime_requirement(plugin))
  {
    // the property cannot be refused, so the plugin simply stays in real time
    LOGDETAIL("[clap-wrapper] auv2: hard realtime requirement, staying in realtime render");
    mode = CLAP_RENDER_REALTIME;
  }

  if (!render->set(plugin, mode))
  {
    LOGDETAIL("[clap-wrapper] auv2: plugin refused render mode {}", (int)mode);
  }
}

OSStatus WrapAsAUV2::CopyClumpName(AudioUnitScope inScope, UInt32 inClumpID, UInt32 inDesiredNameLength,
                                   CFStringRef *outClumpName)
{
  if (outClumpName == nullptr) return kAudioUnitErr_InvalidParameter;
  if (inScope == kAudioUnitScope_Global)
  {
    // By value: the map this came out of belongs to the main thread and may be
    // rewritten the moment the lock inside getClump() is dropped.
    auto p = _clumps.getClump(inClumpID);
    if (p)
    {
      // A desired length of zero means "no limit", not "the empty string". The
      // SDK clamps kAudioUnitParameterName_Full (-1) to zero on the way in, and
      // that is how a host asks for the untruncated name.
      auto len = p->size();
      if (inDesiredNameLength > 0)
      {
        len = std::min(len, (size_t)inDesiredNameLength);
      }
      auto name =
          CFStringCreateWithBytes(NULL, (const UInt8 *)p->data(), len, kCFStringEncodingUTF8, false);
      // Truncation can land in the middle of a UTF-8 sequence, which fails the
      // conversion; a null here with noErr would be released by the host.
      if (name == nullptr) return kAudioUnitErr_InvalidPropertyValue;
      *outClumpName = name;
      return noErr;
    }
  }
  return kAudioUnitErr_InvalidProperty;
}

OSStatus WrapAsAUV2::Start()
{
  // _plugin->start_processing();
  // activateCLAP();
  return noErr;  // Base::Start();
}

OSStatus WrapAsAUV2::Stop()
{
  // _plugin->stop_processing();
  // deactivateCLAP();
  return noErr;  // Base::Stop();
}
void WrapAsAUV2::Cleanup()
{
  LOGINFO("[clap-wrapper] Cleaning up Plugin");
  auto guarantee_mainthread = _plugin->AlwaysMainThread();
  // The editor is AppKit's, so it is destroyed here on the main thread only. A
  // host may uninitialize from another thread (an out-of-process AU host does
  // when its application quits); removing the view there throws in AppKit. Nor
  // can this wait for the main thread: the SDK holds _mainThreadMutex across
  // this call and the view takes it there. The editor stays open - a plugin
  // that is not active may keep its GUI - until its view goes or the instance
  // is destroyed, which both close it on the main thread.
  if (this->_uiIsOpened && !auv2shared_mm_is_main_thread())
  {
    LOGINFO("[clap-wrapper] UI still open, uninitialized off the main thread: left to its view");
  }
  else if (this->_uiIsOpened)
  {
    LOGINFO("[clap-wrapper] !! UI still open, destroying UI and disconnecting view");
    if (_uiconn._canary)
    {
      *_uiconn._canary = 0;       // reset the canary
      _uiconn._canary = nullptr;  // and disconnect it
      if (_plugin->_plugin && _plugin->_ext._gui)
      {
        this->_uiconn._destroyWindow();
      }
    }
  }
  deactivateCLAP();
  releaseHostMIDIOutput();
  Base::Cleanup();
}

Float64 WrapAsAUV2::GetLatency()
{
  if (_plugin && _plugin->_ext._latency)
  {
    auto samplerate = this->GetStreamFormat(kAudioUnitScope_Output, 0).mSampleRate;
    auto latency_in_samples = _instrument ? _instrument->latency(_plugin->_plugin) : _plugin->_ext._latency->get(_plugin->_plugin);
    Float64 latencytime = latency_in_samples / samplerate;

    return latencytime;
  }
  return 0.0;
}

Float64 WrapAsAUV2::GetTailTime()
{
  if (_plugin && _plugin->_ext._tail)
  {
    auto samplerate = this->GetStreamFormat(kAudioUnitScope_Output, 0).mSampleRate;
    // Before Initialize the output format need not be the rate
    // the embedded processor used to express its tail in samples.
    if (_instrument) samplerate = _instrument->sampleRate(_plugin->_plugin);
    auto tailtime_in_samples = (double)(_plugin->_ext._tail->get(_plugin->_plugin));
    Float64 tailtime = tailtime_in_samples / samplerate;

    return tailtime;
  }
  return 0.0;
}

OSStatus WrapAsAUV2::GetPropertyInfo(AudioUnitPropertyID inID, AudioUnitScope inScope,
                                     AudioUnitElement inElement, UInt32 &outDataSize, bool &outWritable)
{
  if (inScope == kAudioUnitScope_Global)
  {
    switch (inID)
    {
      case kAudioUnitProperty_ParameterStringFromValue:
        if (inScope == kAudioUnitScope_Global)
        {
          outDataSize = sizeof(AudioUnitParameterStringFromValue);
          outWritable = false;
          return noErr;
        }
        break;
      case kMusicDeviceProperty_InstrumentCount:
        outDataSize = sizeof(UInt32);
        outWritable = false;
        return noErr;
        break;
      case kAudioUnitProperty_BypassEffect:
        // case kAudioUnitProperty_InPlaceProcessing:
        //
        // Only when the plugin can actually do it. Render() has no bypass
        // branch - the CLAP is processed whatever the property says - so the
        // whole of the wrapper's bypass is SetBypassEffect() writing the
        // plugin's bypass parameter. A CLAP that declares none cannot be
        // bypassed at all, and advertising the property anyway leaves the host
        // showing a bypassed effect that is still processing. Refusing it
        // sends the host to its own way of bypassing an insert.
        if (_bypassParamID == CLAP_INVALID_ID) return kAudioUnitErr_InvalidProperty;
        outWritable = true;
        outDataSize = sizeof(UInt32);
        return noErr;
      case kAudioUnitProperty_OfflineRender:
        outWritable = true;
        outDataSize = sizeof(UInt32);
        return noErr;
#ifdef DUAL_SCHEDULING_ENABLED
      case kMusicDeviceProperty_DualSchedulingMode:
        outWritable = true;
        outDataSize = sizeof(UInt32);
        return noErr;
        break;
#endif
      case kMusicDeviceProperty_SupportsStartStopNote:
        outWritable = true;
        outDataSize = sizeof(UInt32);
        return noErr;
        break;

      // ARA is only advertised when the CLAP has the ARA extension
      case kAudioUnitProperty_ARAFactory:
        if (!_plugin || !_plugin->_ext._ara) return kAudioUnitErr_InvalidProperty;
        outWritable = false;
        outDataSize = sizeof(ARAAudioUnitFactory);
        return noErr;
      case kAudioUnitProperty_ARAPlugInExtensionBindingWithRoles:
        if (!_plugin || !_plugin->_ext._ara) return kAudioUnitErr_InvalidProperty;
        outWritable = false;
        outDataSize = sizeof(ARAAudioUnitPlugInExtensionBinding);
        return noErr;
      case kAudioUnitProperty_ARAPlugInExtensionBinding:
        if (!_plugin || !_plugin->_ext._ara) return kAudioUnitErr_InvalidProperty;
        outWritable = false;
        // ARA 1 hosts pass the struct without the role fields
        outDataSize = offsetof(ARAAudioUnitPlugInExtensionBinding, knownRoles);
        return noErr;

      case kAudioUnitProperty_CocoaUI:
        if (!_plugin->_ext._gui) return kAudioUnitErr_InvalidProperty;
        if (!_plugin->_ext._gui->is_api_supported(_plugin->_plugin, CLAP_WINDOW_API_COCOA, false))
          return kAudioUnitErr_InvalidProperty;
        outWritable = false;
        outDataSize = sizeof(struct AudioUnitCocoaViewInfo);
        return noErr;
        break;

      case kAudioUnitProperty_MIDIOutputCallbackInfo:
        if (_midi_outports.empty()) return kAudioUnitErr_InvalidProperty;
        outDataSize = sizeof(CFArrayRef);
        outWritable = false;
        return noErr;
      case kAudioUnitProperty_SupportsMPE:
        outDataSize = sizeof(UInt32);
        outWritable = false;
        return noErr;
      case kAudioUnitProperty_MIDIOutputCallback:
        if (_midi_outports.empty()) return kAudioUnitErr_InvalidProperty;
        outWritable = true;
        outDataSize = sizeof(AUMIDIOutputCallbackStruct);
        return noErr;
        break;
#if AUSDK_MIDI2_AVAILABLE
      case kAudioUnitProperty_AudioUnitMIDIProtocol:
        outWritable = false;
        outDataSize = sizeof(SInt32);
        return noErr;
        break;
      case kAudioUnitProperty_MIDIOutputEventListCallback:
        outWritable = true;
        outDataSize = sizeof(AUMIDIEventListBlock);
        return noErr;
        break;
      case kAudioUnitProperty_HostMIDIProtocol:
        outWritable = true;
        outDataSize = sizeof(SInt32);
        return noErr;
        break;
#endif

        // custom
      case kAudioUnitProperty_ClapWrapper_UIConnection_id:
        outWritable = false;
        outDataSize = sizeof(free_audio::auv2_wrapper::ui_connection);
        return noErr;
        break;
      default:
        break;
    }
  }
  return Base::GetPropertyInfo(inID, inScope, inElement, outDataSize, outWritable);
}

OSStatus WrapAsAUV2::GetProperty(AudioUnitPropertyID inID, AudioUnitScope inScope,
                                 AudioUnitElement inElement, void *outData)
{
  if (inScope == kAudioUnitScope_Global)
  {
    switch (inID)
    {
      case kAudioUnitProperty_ParameterStringFromValue:
      {
        //         _plugin->_ext._params->value_to_text(
        auto guarantee_mainthread = _plugin->AlwaysMainThread();

        char buf[200];
        auto p = (AudioUnitParameterStringFromValue *)(outData);
        AudioUnitParameterValue current = 0;
        if (!p->inValue)
          if (auto status = GetParameter(p->inParamID, kAudioUnitScope_Global, 0, current))
            return status;
        double value = p->inValue ? *p->inValue : current;
        if (_plugin->_ext._params->value_to_text(_plugin->_plugin, p->inParamID, value, buf, 200))
        {
          p->outString = CFStringCreateWithCString(NULL, buf, kCFStringEncodingUTF8);
          return noErr;
        }
        return kAudioUnitErr_InvalidProperty;
      }
      break;
      case kMusicDeviceProperty_InstrumentCount:
        if (inScope != kAudioUnitScope_Global)
        {
          return kAudioUnitErr_InvalidScope;
        }
        // For a MusicDevice that doesn't support separate instruments (ie. is mono-timbral)
        // then this call should return an instrument count of zero and noErr
        *static_cast<UInt32 *>(outData) = 0;
        if (_autype == AUV2_Type::aumu_musicdevice) return noErr;
        return kAudioUnitErr_InvalidProperty;
        // return  GetInstrumentCount(*static_cast<UInt32*>(outData));

      case kAudioUnitProperty_BypassEffect:
        LOGDETAIL("[clap-wrapper] auv2: host read BypassEffect={}", IsBypassEffect() ? 1 : 0);
        *static_cast<UInt32 *>(outData) = (IsBypassEffect() ? 1 : 0);  // NOLINT
        return noErr;
      case kAudioUnitProperty_OfflineRender:
        *static_cast<UInt32 *>(outData) = (_offlineRender ? 1 : 0);
        return noErr;
        //    case kAudioUnitProperty_InPlaceProcessing:
        //      *static_cast<UInt32*>(outData) = (mProcessesInPlace ? 1 : 0); // NOLINT
        //      return noErr;
      case kAudioUnitProperty_ClapWrapper_UIConnection_id:
        _uiconn._plugin = _plugin.get();
        _uiconn._mainThreadMutex = _mainThreadMutex;
        _uiconn._window = nullptr;
        _uiconn._registerWindow = [this](auto *x, auto *y)
        {
          this->_uiconn._window = x;
          this->_uiconn._canary = y;
        };
        _uiconn._createWindow = [this]
        {
          this->_uiIsOpened = true;
          _plugin->_ext._gui->create(_plugin->_plugin, CLAP_WINDOW_API_COCOA, false);
        };
        _uiconn._destroyWindow = [this]
        {
          // this must exist
          _plugin->_ext._gui->destroy(_plugin->_plugin);

          // Nothing may message the view after this point: onIdle() services
          // parked resize requests through it, and the view is on its way out.
          this->_uiconn._window = nullptr;
          this->_uiIsOpened = false;
          if (this->_uiconn._canary)
          {
            *(this->_uiconn._canary) = 0;
          }
        };
        *static_cast<ui_connection *>(outData) = _uiconn;
        return noErr;

      // ARA: the host passes the struct in with the magic number set and reads the result
      // from the same struct (like AudioUnitParameterStringFromValue)
      case kAudioUnitProperty_ARAFactory:
      {
        if (!_plugin || !_plugin->_ext._ara) return kAudioUnitErr_InvalidProperty;
        auto *p = static_cast<ARAAudioUnitFactory *>(outData);
        if (p->inOutMagicNumber != kARAAudioUnitMagic) return kAudioUnitErr_InvalidPropertyValue;
        auto guarantee_mainthread = _plugin->AlwaysMainThread();
        p->outFactory = _plugin->_ext._ara->get_factory(_plugin->_plugin);
        if (!p->outFactory) return kAudioUnitErr_InvalidProperty;
        return noErr;
      }
      case kAudioUnitProperty_ARAPlugInExtensionBindingWithRoles:
      case kAudioUnitProperty_ARAPlugInExtensionBinding:
      {
        if (!_plugin || !_plugin->_ext._ara) return kAudioUnitErr_InvalidProperty;
        auto *p = static_cast<ARAAudioUnitPlugInExtensionBinding *>(outData);
        if (p->inOutMagicNumber != kARAAudioUnitMagic) return kAudioUnitErr_InvalidPropertyValue;
        // binding is allowed once, before the unit is initialized - also when the plugin
        // refused the first attempt, the CLAP has been called already
        if (IsInitialized() || _araBound) return kAudioUnitErr_Initialized;
        _araBound = true;
        // the ARA 1 struct has no role fields, ARA 1 hosts use all three roles
        constexpr ARAPlugInInstanceRoleFlags allRoles =
            kARAPlaybackRendererRole | kARAEditorRendererRole | kARAEditorViewRole;
        const bool withRoles = (inID == kAudioUnitProperty_ARAPlugInExtensionBindingWithRoles);
        auto guarantee_mainthread = _plugin->AlwaysMainThread();
        p->outPlugInExtension = _plugin->_ext._ara->bind_to_document_controller(
            _plugin->_plugin, p->inDocumentControllerRef, withRoles ? p->knownRoles : allRoles,
            withRoles ? p->assignedRoles : allRoles);
        if (!p->outPlugInExtension) return kAudioUnitErr_InvalidPropertyValue;
        return noErr;
      }

      case kAudioUnitProperty_CocoaUI:
        LOGINFO("[clap-wrapper] Property: kAudioUnitProperty_CocoaUI {}",
                (_plugin) ? "plugin" : "no plugin");
        if (_plugin && _plugin->_ext._gui &&
            (_plugin->_ext._gui->is_api_supported(_plugin->_plugin, CLAP_WINDOW_API_COCOA, false)))
        {
          fillAudioUnitCocoaView(((AudioUnitCocoaViewInfo *)outData), _plugin);
          LOGINFO("[clap-wrapper] kAudioUnitProperty_CocoaUI complete");
          return noErr;  // sizeof(AudioUnitCocoaViewInfo);
        }
        else
        {
          LOGINFO("[clap-wrapper] Mysterious: kAudioUnitProperty_CocoaUI although now plugin ext");
          fillAudioUnitCocoaView(((AudioUnitCocoaViewInfo *)outData), _plugin);
          return noErr;
        }
        return kAudioUnitErr_InvalidProperty;
        break;
      case kAudioUnitProperty_SupportsMPE:
        *static_cast<UInt32 *>(outData) = (_midi_supported_dialects & CLAP_NOTE_DIALECT_MIDI_MPE) != 0;
        return noErr;
      case kAudioUnitProperty_MIDIOutputCallbackInfo:
        if (_midi_outports.size() > 0)
        {
          CFMutableArrayRef callbackArray =
              CFArrayCreateMutable(NULL, _midi_outports.size(), &kCFTypeArrayCallBacks);

          for (const auto &portinfo : _midi_outports)
          {
            CFStringRef str =
                CFStringCreateWithCString(NULL, portinfo->_info.name, kCFStringEncodingUTF8);
            CFArrayAppendValue(callbackArray, str);
          }

          CFArrayRef array = CFArrayCreateCopy(NULL, callbackArray);

          *(CFArrayRef *)outData = array;

          CFRelease(callbackArray);

          return noErr;
        }
        return kAudioUnitErr_InvalidProperty;
        break;
#ifdef DUAL_SCHEDULING_ENABLED
      case kMusicDeviceProperty_DualSchedulingMode:
        // yes we do
        // *static_cast<UInt32*>(outData) = 1;
        return noErr;
        break;
#endif
      case kMusicDeviceProperty_SupportsStartStopNote:
        // TODO: change this when figured out how the NoteParamsControlValue actually do work.
        *static_cast<UInt32 *>(outData) = 1;
        return noErr;
        break;
#if AUSDK_MIDI2_AVAILABLE
      case kAudioUnitProperty_AudioUnitMIDIProtocol:
        // the protocol we want our MIDI input delivered in: MIDI 2.0 only when
        // the hosted plugin actually prefers the MIDI2 note dialect, otherwise
        // MIDI 1.0 so everything flows through the (richer) MIDI1 translation.
        *static_cast<SInt32 *>(outData) =
            (_midi_preferred_dialect == CLAP_NOTE_DIALECT_MIDI2) ? kMIDIProtocol_2_0 : kMIDIProtocol_1_0;
        return noErr;
        break;
#endif
      default:
        break;
    }
  }
  return Base::GetProperty(inID, inScope, inElement, outData);
}
OSStatus WrapAsAUV2::SetProperty(AudioUnitPropertyID inID, AudioUnitScope inScope,
                                 AudioUnitElement inElement, const void *inData, UInt32 inDataSize)
{
  if (inScope == kAudioUnitScope_Global)
  {
    switch (inID)
    {
      case kAudioUnitProperty_BypassEffect:
      {
        if (inDataSize < sizeof(UInt32))
        {
          return kAudioUnitErr_InvalidPropertyValue;
        }

        const bool tempNewSetting = *static_cast<const UInt32 *>(inData) != 0;
        LOGDETAIL("[clap-wrapper] auv2: host set BypassEffect={} (was {})", tempNewSetting ? 1 : 0,
                  IsBypassEffect() ? 1 : 0);
        // we're changing the state of bypass
        if (tempNewSetting != IsBypassEffect())
        {
          if (!_instrument && !tempNewSetting && IsBypassEffect() && IsInitialized())
          {  // turning bypass off and we're initialized
            // Reset the CLAP processor's audio history before resuming from bypass.
            Reset(kAudioUnitScope_Global, 0);
          }
          SetBypassEffect(tempNewSetting);
        }
        return noErr;
      }
      //    case kAudioUnitProperty_InPlaceProcessing:
      //      mProcessesInPlace = *static_cast<const UInt32*>(inData) != 0;
      //      return noErr;
      break;
      case kAudioUnitProperty_OfflineRender:
      {
        if (inDataSize < sizeof(UInt32)) return kAudioUnitErr_InvalidPropertyValue;
        const bool offline = *static_cast<const UInt32 *>(inData) != 0;
        LOGDETAIL("[clap-wrapper] auv2: host set OfflineRender={} (was {})", offline ? 1 : 0,
                  _offlineRender ? 1 : 0);
        if (offline != _offlineRender)
        {
          _offlineRender = offline;
          applyRenderMode();
        }
        return noErr;
      }
      case kAudioUnitProperty_MIDIOutputCallbackInfo:
      case kAudioUnitProperty_ParameterStringFromValue:
      case kAudioUnitProperty_SupportsMPE:
        return kAudioUnitErr_PropertyNotWritable;
#if AUSDK_MIDI2_AVAILABLE
      case kAudioUnitProperty_MIDIOutputEventListCallback:
      {
        if (inDataSize < sizeof(AUMIDIEventListBlock)) return kAudioUnitErr_InvalidPropertyValue;
        AUMIDIEventListBlock newblk = nullptr;
        if (inData)
        {
          auto blk = *static_cast<const AUMIDIEventListBlock *>(inData);
          if (blk) newblk = Block_copy(blk);
        }
        // Render may be invoking the current block on the audio thread right now:
        // swap atomically and retire the old block instead of releasing it here.
        // Retired blocks are released in deactivateCLAP()/~WrapAsAUV2.
        auto oldblk = _midioutput_hosteventlistblock.exchange(newblk);
        if (oldblk) _retiredEventListBlocks.push_back(oldblk);
        return noErr;
      }
      case kAudioUnitProperty_HostMIDIProtocol:
        if (inDataSize < sizeof(SInt32)) return kAudioUnitErr_InvalidPropertyValue;
        _host_midi_protocol = static_cast<MIDIProtocolID>(*static_cast<const SInt32 *>(inData));
        return noErr;
        break;
#else
      case kAudioUnitProperty_MIDIOutputEventListCallback:
        break;
#endif
      case kAudioUnitProperty_MIDIOutputCallback:
        if (_midi_outports.empty()) return kAudioUnitErr_InvalidProperty;
        if (inDataSize < sizeof(AUMIDIOutputCallbackStruct)) return kAudioUnitErr_InvalidPropertyValue;

        if (inData)
        {
          _midioutput_hostcallback = *static_cast<const AUMIDIOutputCallbackStruct *>(inData);
        }
        else
        {
          _midioutput_hostcallback.midiOutputCallback = nullptr;
          _midioutput_hostcallback.userData = nullptr;
        }
        return noErr;
        break;

#ifdef DUAL_SCHEDULING_ENABLED

      case kMusicDeviceProperty_DualSchedulingMode:
      {
        auto x = *static_cast<const UInt32 *>(inData);
        if (x > 0) LOGINFO("Host supports DualSchedulung Mode");
        _midi_dualscheduling_mode = (x != 0);
        return noErr;
      }
      break;
#endif
      case kMusicDeviceProperty_SupportsStartStopNote:
      {
        // TODO: we probably want to use start/stop note
        auto x = *static_cast<const UInt32 *>(inData);
        (void)x;
        return noErr;
      }
      break;

      default:
        break;
    }
  }
  auto xxx = Base::SetProperty(inID, inScope, inElement, inData, inDataSize);
  if (xxx == kAudioUnitErr_InvalidElement)
  {
    ;
  }
  return xxx;
}

OSStatus WrapAsAUV2::SetRenderNotification(AURenderCallback inProc, void *inRefCon)
{
  // activateCLAP();

  return Base::SetRenderNotification(inProc, inRefCon);
}

OSStatus WrapAsAUV2::RemoveRenderNotification(AURenderCallback inProc, void *inRefCon)
{
  // deactivateCLAP();
  return Base::RemoveRenderNotification(inProc, inRefCon);
}

void WrapAsAUV2::latency_changed()
{
  const HostCall call(this);
  PropertyChanged(kAudioUnitProperty_Latency, kAudioUnitScope_Global, 0);
}

void WrapAsAUV2::tail_changed()
{
  // CLAP tail.changed is an audio-thread callback.
  _tailChanged = true;
}

void WrapAsAUV2::addAudioBusFrom(int bus, const clap_audio_port_info_t *info, bool is_input)
{
  // add/set audio bus configuration from info to appropriate scope
  LOGINFO("[clap-wrapper]     - add bus {} : {}", bus, is_input ? "In" : "Out");
  if (is_input)
  {
    addInputBus(bus, info);
  }
  else
  {
    addOutputBus(bus, info);
  }
}

void WrapAsAUV2::addInputBus(int bus, const clap_audio_port_info_t *info)
{
  auto &busref = Input(bus);

  CFStringRef busNameString = CFStringCreateWithCString(NULL, info->name, kCFStringEncodingUTF8);
  busref.SetName(busNameString);
  CFRelease(busNameString);

  auto sf = busref.GetStreamFormat();
  sf.mChannelsPerFrame = info->channel_count;
  busref.SetStreamFormat(sf);
}
void WrapAsAUV2::addOutputBus(int bus, const clap_audio_port_info_t *info)
{
  auto &busref = Output(bus);

  CFStringRef busNameString = CFStringCreateWithCString(NULL, info->name, kCFStringEncodingUTF8);
  busref.SetName(busNameString);
  CFRelease(busNameString);

  auto sf = busref.GetStreamFormat();
  sf.mChannelsPerFrame = info->channel_count;
  busref.SetStreamFormat(sf);
}

std::vector<clap_audio_port_configuration_request_t> WrapAsAUV2::mainBusConfigurationRequests(
    uint32_t mainInChannels, uint32_t mainOutChannels, uint32_t nonMainChannels) const
{
  // One request per port, mirroring the VST3 wrapper's setBusArrangements
  // (wrapasvst3.cpp): main ports get the given counts, non-main ports keep
  // their current ones -- or, when nonMainChannels is non-zero, move to that.
  std::vector<clap_audio_port_configuration_request_t> requests;
  auto addRequest = [&requests](bool isInput, uint32_t port, uint32_t channels)
  {
    clap_audio_port_configuration_request_t request{};
    request.is_input = isInput;
    request.port_index = port;
    request.channel_count = channels;
    request.port_type =
        (channels == 1) ? CLAP_PORT_MONO : ((channels == 2) ? CLAP_PORT_STEREO : nullptr);
    request.port_details = nullptr;
    requests.push_back(request);
  };

  auto const nonMain = [nonMainChannels](uint32_t current)
  { return nonMainChannels ? nonMainChannels : current; };

  for (size_t i = 0; i < _inputPortCache.size(); ++i)
    addRequest(true, static_cast<uint32_t>(i),
               _inputPortCache[i].isMain ? mainInChannels : nonMain(_inputPortCache[i].channelCount));
  for (size_t i = 0; i < _outputPortCache.size(); ++i)
    addRequest(false, static_cast<uint32_t>(i),
               _outputPortCache[i].isMain ? mainOutChannels : nonMain(_outputPortCache[i].channelCount));

  return requests;
}

void WrapAsAUV2::recordBusChannelCounts(ChannelCapsCache &caps) const
{
  auto ap = _plugin->_ext._audioports;
  auto pl = _plugin->_plugin;
  caps.inputBusChannels.clear();
  caps.outputBusChannels.clear();
  for (bool isInput : {true, false})
  {
    const auto count = ap->count(pl, isInput);
    for (uint32_t i = 0; i < count; ++i)
    {
      clap_audio_port_info inf;
      ap->get(pl, i, isInput, &inf);
      (isInput ? caps.inputBusChannels : caps.outputBusChannels).push_back(inf.channel_count);
    }
  }
}

// Ports past the AU element counts (frozen at PostConstructor) are cached but
// get no bus; the process adapter clamps to the element counts the same way.
void WrapAsAUV2::refreshPortCachesAndBusses()
{
  auto ap = _plugin->_ext._audioports;
  auto pl = _plugin->_plugin;
  const size_t numInputElements = Inputs().GetNumberOfElements();
  const size_t numOutputElements = Outputs().GetNumberOfElements();

  _inputPortCache.clear();
  const auto numAudioInputs = ap->count(pl, true);
  for (uint32_t i = 0; i < numAudioInputs; ++i)
  {
    clap_audio_port_info inf;
    ap->get(pl, i, true, &inf);
    _inputPortCache.push_back({inf.channel_count, (inf.flags & CLAP_AUDIO_PORT_IS_MAIN) != 0});
    if (i < numInputElements) addInputBus(static_cast<int>(i), &inf);
  }

  _outputPortCache.clear();
  const auto numAudioOutputs = ap->count(pl, false);
  for (uint32_t i = 0; i < numAudioOutputs; ++i)
  {
    clap_audio_port_info inf;
    ap->get(pl, i, false, &inf);
    _outputPortCache.push_back({inf.channel_count, (inf.flags & CLAP_AUDIO_PORT_IS_MAIN) != 0});
    if (i < numOutputElements) addOutputBus(static_cast<int>(i), &inf);
  }
}

bool WrapAsAUV2::applyConfigurationFromBusFormats()
{
  // Nothing to reconcile unless the PostConstructor probe found alternate
  // layouts: without them ValidFormat pinned every bus to its port's count.
  if (_channelCapsCache.empty() || !_plugin->_ext._audioports ||
      !_plugin->_ext._configurable_audio_ports)
    return true;

  // What the host settled on, every bus of it. AU elements map 1:1 to the CLAP
  // ports scanned at PostConstructor, but a plugin that changes its port *count*
  // in apply_configuration can leave the caches longer than the element scopes,
  // and ausdk's Input()/Output() throw on an element that does not exist - so
  // never look past the element counts.
  //
  //   Every bus and not the main ones alone. ValidFormat vets one scope at a
  // time, because that is how a host sets formats, so it can only ask whether
  // *some* probed layout gives *that* bus that width - and a host can therefore
  // legally land on a combination no single layout has. Asking the plugin for
  // exactly what the host set is what turns that into a refusal here rather
  // than into an AU element whose channel count the active plugin's port does
  // not share, which the render path would then write past.
  bool mismatch = false;
  // only the diagnostic below reads these, and that compiles away at
  // CLAP_WRAPPER_LOGLEVEL=0
  [[maybe_unused]] uint32_t mainInChannels = 0, mainOutChannels = 0;

  const size_t numInputElements = Inputs().GetNumberOfElements();
  const size_t numOutputElements = Outputs().GetNumberOfElements();

  std::vector<clap_audio_port_configuration_request_t> requests;
  auto addRequest = [&requests](bool isInput, size_t port, uint32_t channels)
  {
    clap_audio_port_configuration_request_t request{};
    request.is_input = isInput;
    request.port_index = static_cast<uint32_t>(port);
    request.channel_count = channels;
    request.port_type =
        (channels == 1) ? CLAP_PORT_MONO : ((channels == 2) ? CLAP_PORT_STEREO : nullptr);
    request.port_details = nullptr;
    requests.push_back(request);
  };

  for (size_t i = 0; i < _inputPortCache.size() && i < numInputElements; ++i)
  {
    const uint32_t channels =
        Input(static_cast<AudioUnitElement>(i)).GetStreamFormat().mChannelsPerFrame;
    mismatch |= (channels != _inputPortCache[i].channelCount);
    if (_inputPortCache[i].isMain) mainInChannels = channels;
    addRequest(true, i, channels);
  }
  for (size_t i = 0; i < _outputPortCache.size() && i < numOutputElements; ++i)
  {
    const uint32_t channels =
        Output(static_cast<AudioUnitElement>(i)).GetStreamFormat().mChannelsPerFrame;
    mismatch |= (channels != _outputPortCache[i].channelCount);
    if (_outputPortCache[i].isMain) mainOutChannels = channels;
    addRequest(false, i, channels);
  }

  if (!mismatch) return true;

  const bool applied = _plugin->_ext._configurable_audio_ports->apply_configuration(
      _plugin->_plugin, requests.data(), static_cast<uint32_t>(requests.size()));

  if (!applied)
  {
    LOGINFO("[clap-wrapper] could not apply an audio port configuration for {}/{} channels",
            mainInChannels, mainOutChannels);
    return false;
  }

  // The port layout changed: refresh the snapshots and the bus names/formats
  // from the rescanned ports. The plugin is still deactivated here, so the
  // scan is legal.
  refreshPortCachesAndBusses();

  LOGINFO("[clap-wrapper] applied audio port configuration for {}/{} channels", mainInChannels,
          mainOutChannels);
  return true;
}

bool WrapAsAUV2::activateCLAP()
{
  if (_plugin)
  {
    assert(!_clapActive);
    // Reconcile the host-chosen bus formats with the plugin's port layout
    // before anything reads the ports: main thread, plugin deactivated. A
    // failure here must fail the activation: ValidFormat can only vet each
    // scope on its own (AU hosts set formats one SetProperty at a time), so
    // the host can legally land on an input/output *pair* the plugin
    // rejects - and activating anyway would size the AU render buffers
    // differently from the plugin's ports, which is a heap overrun in the
    // render path.
    if (!applyConfigurationFromBusFormats())
    {
      return false;
    }

    auto maxSampleFrames = Base::GetMaxFramesPerSlice();
    auto minSampleFrames = (maxSampleFrames >= 16) ? 16 : 1;
    _plugin->setBlockSizes(minSampleFrames, maxSampleFrames);
    _plugin->setSampleRate(Output(0).GetStreamFormat().mSampleRate);

    // set whenever the host changes it; once more here for a plugin that only reads it at activation
    applyRenderMode();

    // the plugin's actually-declared audio port counts (0 when it has no
    // audio-ports extension); these may be fewer than the AU element counts
    uint32_t clapAudioInputs = 0, clapAudioOutputs = 0;
    if (_plugin->_ext._audioports)
    {
      clapAudioInputs = _plugin->_ext._audioports->count(_plugin->_plugin, true);
      clapAudioOutputs = _plugin->_ext._audioports->count(_plugin->_plugin, false);
    }

    {
      ClapWrapper::detail::shared::SpinLockGuard processGuard(_processLock);
      // A host may restore automation before Initialize and never run idle.
      {
        auto guarantee_mainthread = _plugin->AlwaysMainThread();
        flushParameters();
      }

      if (!_processAdapter) _processAdapter = std::make_unique<Clap::AUv2::ProcessAdapter>();
      _processAdapter->setupProcessing(Inputs(), Outputs(), _plugin->_plugin, _plugin->_ext._params,
                                       this, &_parametertree, this, maxSampleFrames,
                                       _midi_preferred_dialect, _midi_supported_dialects,
                                       clapAudioInputs, clapAudioOutputs);
      // The deactivated-state flush adapter has no further use: its parameter
      // events have just been delivered, and the gestures it was tracking belong
      // to the real one now.
      _flushAdapter.reset();
    }

    if (!_plugin->activate())
    {
      // Take the process adapter built above back down: with no active plugin
      // behind it, nothing would ever drain what SetParameter queues on it.
      deactivateCLAP();
      return false;
    }
    _clapActive = true;

    _clapProcessing = _plugin->start_processing();
    if (!_clapProcessing)
    {
      deactivateCLAP();
      return false;
    }
    _initialized = true;
    return true;
  }
  return false;
}

void WrapAsAUV2::deactivateCLAP()
{
  if (_plugin)
  {
    {
      ClapWrapper::detail::shared::SpinLockGuard processGuard(_processLock);
      _initialized = false;
      while (_callbacks.load()) std::this_thread::yield();
      _notes.drain([](const Midi &) {});
      _lostNotes = false;
      if (auto *flushAdapter = ensureFlushAdapter())
      {
        if (_processAdapter && _processAdapter->transferPendingParametersTo(*flushAdapter) > 0)
        {
          // Nothing else would ask: the transfer is not a SetParameter, and the
          // idle tick only flushes when something has asked it to.
          _requestedFlush = true;
        }
      }

      _processAdapter.reset();
    }
    if (_clapProcessing)
    {
      _plugin->stop_processing();
      _clapProcessing = false;
    }
    if (_clapActive)
    {
      _plugin->deactivate();
      _clapActive = false;
    }
  }
}

// Only when the AU itself is going away. A restart the plugin asked for cycles
// the CLAP underneath a still-initialized AU, and the host does not reinstall
// what it handed us through SetProperty -- so dropping these there would lose
// MIDI output for the rest of the session.
void WrapAsAUV2::releaseHostMIDIOutput()
{
  _midioutput_hostcallback = {nullptr, nullptr};
#if AUSDK_MIDI2_AVAILABLE
  // No render can run once the AU is uninitialized: drop the event-list block
  // too (a stale block would shadow a legacy callback installed on the next
  // initialization) and release everything retired by SetProperty swaps.
  if (auto blk = _midioutput_hosteventlistblock.exchange(nullptr)) Block_release(blk);
  for (auto blk : _retiredEventListBlocks) Block_release(blk);
  _retiredEventListBlocks.clear();
#endif
}

OSStatus WrapAsAUV2::Reset(AudioUnitScope scope, AudioUnitElement element)
{
  const auto result = Base::Reset(scope, element);
  if (result != noErr) return result;
  // Distinguish notes queued before the reset from those played after it.
  ++_epoch;
  return noErr;
}

OSStatus WrapAsAUV2::Render(AudioUnitRenderActionFlags &inFlags, const AudioTimeStamp &inTimeStamp,
                            UInt32 inFrames)
{
  // None of the flags a host may set on the way in mean "do not process":
  // DoNotCheckRenderArgs only tells AUBase to skip its argument checks, and an
  // input the upstream unit marked silent still has to reach a plugin that may
  // have a tail. Only the offline phases that are not a render pass are refused,
  // and this is not an offline unit, so they should never arrive at all.
  constexpr AudioUnitRenderActionFlags cannotProcess =
      kAudioOfflineUnitRenderAction_Preflight | kAudioOfflineUnitRenderAction_Complete;

  Callback callback(_callbacks);
  if (_initialized && !(inFlags & cannotProcess))
  {
    // do the render dance
    // The adapter hands these to PullInput, which ORs in whatever the upstream
    // unit reports -- including its own OutputIsSilence. Ours is set below, on
    // purpose; inheriting it would tell the host this plugin rendered silence.
    AudioUnitRenderActionFlags pullFlags = inFlags;
    Clap::AUv2::ProcessData data{pullFlags, inTimeStamp, inFrames, this};

    // retrieve musical information for this render block

    auto hcb = GetHostCallbackInfo();
    if (hcb.transportStateProc2)
    {
      data._AUtransportValid =
          (noErr == (hcb.transportStateProc2)(hcb.hostUserData, &data._isPlaying, &data._isRecording,
                                              &data._transportChanged, &data._currentSongPosInSeconds,
                                              &data._isLooping, &data._cycleStart, &data._cycleEnd));
    }
    else
    {
      data._isRecording = FALSE;

      data._AUtransportValid =
          (noErr == CallHostTransportState(&data._isPlaying, &data._transportChanged,
                                           &data._currentSongPosInSeconds, &data._isLooping,
                                           &data._cycleStart, &data._cycleEnd));
    }

    data._currentSongPosInSeconds /= std::max(_plugin->getSampleRate(), 1.0);  // just in case
    data._AUbeatAndTempoValid = (noErr == CallHostBeatAndTempo(&data._beat, &data._tempo));
    data._AUmusicalTimeValid =
        (noErr == CallHostMusicalTimeLocation(&data._offsetToNextBeat, &data._musicalNumerator,
                                              &data._musicalDenominator, &data._currentDownBeat));
    // Get output buffer list and extract the i/o buffer pointers.
    // The loop is done so that an arbitrary number of output busses
    // with an arbitrary number of output channels is mapped onto a
    // continuous array of float buffers for the VST process function

    auto it_is = _plugin->AlwaysAudioThread();

    // Detach the batch before sampling the reset epoch. A new key
    // published after a concurrent reset can never be in an older batch.
    const bool lost = _lostNotes.exchange(false);
    _notes.drain([&](const Midi &m) {
      if (!lost && m.epoch == _renderEpoch)
        _processAdapter->addMIDIEvent(m.status, m.first, m.second, m.offset);
    }, [&] {
      const auto epoch = _epoch.load();
      if (_renderEpoch != epoch || lost)
      {
        _renderEpoch = epoch;
        _processAdapter->reset();
        _plugin->reset();
      }
    });
    applyChanges(*_processAdapter, inFrames);
    _processAdapter->process(data);

    {
      for (auto &i : _midi_outports)
      {
        if (i->hasEvents())
        {
#if AUSDK_MIDI2_AVAILABLE
          // prefer the modern UMP/EventList path when the host provided one
          // (load once: SetProperty may swap the block concurrently)
          if (auto evtblock = _midioutput_hosteventlistblock.load())
          {
            auto evtlist = i->getMIDIEventList();
            [[maybe_unused]] OSStatus result =
                evtblock(static_cast<AUEventSampleTime>(inTimeStamp.mSampleTime),
                         static_cast<uint8_t>(i->_auport), evtlist);
            assert(result == noErr);
          }
          else
#endif
              if (_midioutput_hostcallback.midiOutputCallback)
          {
            auto userd = _midioutput_hostcallback.userData;
            auto pktlist = i->getMIDIPacketList();
            auto fn = _midioutput_hostcallback.midiOutputCallback;
            [[maybe_unused]] OSStatus result = (*fn)(userd, &inTimeStamp, i->_auport, pktlist);
            assert(result == noErr);
          }
        }
        i->clear();
      }
    }
    // currently, the output events a     re processed directly
    //    _processAdapter->foreachOutputEvent([this]
    //                                        ()
    //                                        {}
    //                                        );

    // The plugin rendered: whatever silence the host or an upstream unit
    // claimed on the way in does not describe this output.
    inFlags &= static_cast<AudioUnitRenderActionFlags>(~kAudioUnitRenderAction_OutputIsSilence);
  }
  else
  {
    // Never replay cached samples for a disabled render.
    const auto numOutputs = Outputs().GetNumberOfElements();
    for (UInt32 i = 0; i < numOutputs; ++i)
    {
      AudioBufferList &buffers = Output(i).PrepareBuffer(inFrames);
      for (UInt32 j = 0; j < buffers.mNumberBuffers; ++j)
      {
        std::memset(buffers.mBuffers[j].mData, 0, buffers.mBuffers[j].mDataByteSize);
      }
    }
    inFlags |= kAudioUnitRenderAction_OutputIsSilence;
  }
  return noErr;
}

void WrapAsAUV2::onBeginEdit(clap_id id)
{
  _openGestures.fetch_add(1, std::memory_order_relaxed);

  _queueToUI.tryPush(BeginEvent(id));
}

void WrapAsAUV2::onPerformEdit(const clap_event_param_value_t *value)
{
  _queueToUI.tryPush(ValueEvent(value));
}

void WrapAsAUV2::onEndEdit(clap_id id)
{
  // Never below zero: an end without a begin must not make a later gesture
  // look closed while it is still open.
  auto open = _openGestures.load(std::memory_order_relaxed);
  while (open > 0 && !_openGestures.compare_exchange_weak(open, open - 1, std::memory_order_relaxed))
  {
  }

  _queueToUI.tryPush(EndEvent(id));
}

void WrapAsAUV2::pushQueuedEventsToHost()
{
  queueEvent e;
  while (this->_queueToUI.pop(e))
  {
    switch (e._type)
    {
      case queueEvent::type::editstart:
      {
        queueParameter(kAudioUnitEvent_BeginParameterChangeGesture, e._data._id);
      }
      break;
      case queueEvent::type::editend:
      {
        queueParameter(kAudioUnitEvent_EndParameterChangeGesture, e._data._id);
      }
      break;
      case queueEvent::type::editvalue:
      {
        // `_data._id` is the wrong member here and always has been: a
        // ValueEvent fills `_data._value`, and `_id` aliases the event
        // header's `size` field, so every parameter in this branch was
        // addressed as 32. The two other wrappers read `_value.param_id`.
        const auto paramId = (AudioUnitParameterID)e._data._value.param_id;

        Globals()->SetParameter(paramId, e._data._value.value);
        noteBypassParameterValue(e._data._value.param_id, e._data._value.value);

        queueParameter(kAudioUnitEvent_ParameterValueChange, paramId);
      }
      break;
    }
  }
}

void WrapAsAUV2::onIdle()
{
  // Preserve pending work when a host lifecycle call owns the CLAP main-thread state.
  // Waiting here could block the real UI thread while host initialization waits for it.
  const std::unique_lock<ausdk::AUMutex> mainThreadGuard(*_mainThreadMutex, std::try_to_lock);
  if (!mainThreadGuard.owns_lock() || _mainThreadMutex->closed || !_plugin) return;

  if (_renderErrorChanged.exchange(false))
    queueProperty(kAudioUnitProperty_LastRenderError, kAudioUnitScope_Global, 0);
  if (_tailChanged.exchange(false))
    PropertyChanged(kAudioUnitProperty_TailTime, kAudioUnitScope_Global, 0);

  pushQueuedEventsToHost();

  if (_presetListChanged.exchange(false))
  {
    // The crawl finished (or found more). Rebuild and tell the host to
    // re-read; PropertyChanged is main-thread work, which is why the crawl
    // thread only set a flag.
    {
      std::lock_guard<std::mutex> lock(_presetCacheMutex);
      _presetCacheBuilt = false;
    }
    rebuildPresetCache();
    PropertyChanged(kAudioUnitProperty_FactoryPresets, kAudioUnitScope_Global, 0);
  }

  if (_bypassChanged.exchange(false))
  {
    // The bypass moved from the plugin's side (see noteBypassParameterValue).
    // The host's own bypass button follows this property and nothing else, so
    // without it the button and the audio disagree until something else
    // happens to refresh it.
    LOGINFO("[clap-wrapper] auv2: bypass now {} (announced from the plugin side)",
            _isBypassed ? "on" : "off");
    PropertyChanged(kAudioUnitProperty_BypassEffect, kAudioUnitScope_Global, 0);
  }

  // Not while the plugin is in a parameter gesture. Logic records none of the
  // parameter changes of a gesture that the PresentPreset notification below
  // arrives in, as if it were a preset load - in Latch and Write the lane
  // keeps the value from before the touch. A plugin can easily get there:
  // the change that a gesture reports is often a change to its state as well,
  // and a mark_dirty() for it reaches onIdle() before the gesture has ended.
  // Once every gesture has ended the host has recorded what it needed, and the
  // notification goes out on the next idle tick.
  bool holdMarkDirty = false;
  if ((_requestMarkDirty || _heldClassInfo) && _openGestures.load(std::memory_order_relaxed) > 0)
  {
    const auto now = std::chrono::steady_clock::now();
    if (!_markDirtyHeldSince) _markDirtyHeldSince = now;
    holdMarkDirty = now - *_markDirtyHeldSince < kMaxMarkDirtyHold;
  }

  if (!holdMarkDirty && (_requestMarkDirty || _heldClassInfo))
  {
    const bool dirty = _requestMarkDirty.exchange(false);
    _heldClassInfo = false;
    _markDirtyHeldSince.reset();

    // The plugin's state no longer matches what the host last read. Apple's
    // v2->v3 bridge turns this into a KVO notification on the AUAudioUnit's
    // fullState, so v3 hosts hear it too.
    PropertyChanged(kAudioUnitProperty_ClassInfo, kAudioUnitScope_Global, 0);
    // Logic Pro does not listen to ClassInfo: a plugin whose state is not
    // (only) its parameters changed, called mark_dirty, and Logic's Compare
    // button stayed dark. What Logic does hear is the preset changing, so that
    // is announced as well. The preset itself is unchanged, and a host that
    // reads it gets the same answer as before.
    if (dirty) PropertyChanged(kAudioUnitProperty_PresentPreset, kAudioUnitScope_Global, 0);
  }

  if (_requestUICallback)
  {
    _requestUICallback = false;
    if (_plugin)
    {
      auto guarantee_mainthread = _plugin->AlwaysMainThread();
      _plugin->_plugin->on_main_thread(_plugin->_plugin);
    }
  }

  // A resize the plugin asked for off the main thread, parked by
  // gui_request_resize(). The exchange also drops a request whose editor has gone
  // away in the meantime.
  if (const auto packedSize = _requestedUISize.exchange(0); packedSize != 0 && _uiconn._window)
  {
    auto guarantee_mainthread = _plugin->AlwaysMainThread();
    auv2shared_mm_request_resize(_uiconn._window, packedSize >> 16, packedSize & 0xffff);
  }

  if (_requestRestart.exchange(false) && _plugin && !_instrument)
  {
    // AU has no host-facing "reinitialize me", but it needs none: the wrapper
    // owns the CLAP's activate/deactivate itself, so it can cycle it underneath
    // a still-initialized AU. The standalone does the same thing.
    auto guarantee_mainthread = _plugin->AlwaysMainThread();

    // Deactivation waits for any callback that saw the old adapter.
    bool wasInitialized;
    {
      ClapWrapper::detail::shared::SpinLockGuard processGuard(_processLock);
      wasInitialized = _initialized.exchange(false);
    }

    if (wasInitialized)
    {
      deactivateCLAP();
      // Cannot fail for the format-pair reason Initialize guards against:
      // the formats have not changed since the last successful activation.
      // If it fails anyway, _initialized stays false and renders are silent
      // until request_process() below or the host's next Initialize recovers.
      if (!activateCLAP())
      {
        LOGINFO("[clap-wrapper] restart: could not reactivate the plugin");
      }
    }
  }

  // After the restart branch on purpose: a restart asked for in the same tick
  // ends with the plugin activated and processing, which is what a wake would
  // have been asking for anyway.
  if (_requestProcess.exchange(false) && _plugin)
  {
    auto guarantee_mainthread = _plugin->AlwaysMainThread();

    // AU offers a plugin nothing like this: there is no way to make the host
    // start pulling Render(). What the wrapper does own is the CLAP's own
    // activate/start_processing pair, which it drives from AU Initialize() --
    // so if the AU is initialized and the CLAP is not running underneath it,
    // stand it back up. No lock is needed to decide that: activateCLAP()
    // publishes _initialized last, and a render that reads it false outputs
    // silence without touching the plugin.
    if (IsInitialized() && !_initialized)
    {
      activateCLAP();
    }

    // Whatever parameter traffic the request was really about is the flush
    // below's problem, in either direction: ask for one.
    _requestedFlush = true;
  }

  if (_instrument)
  {
    // Never borrow the render adapter, including across a stopped transport.
    if (_plugin->_ext._tail) {
      const auto samples = _plugin->_ext._tail->get(_plugin->_plugin);
      if (samples != _lastTail)
      {
        _lastTail = samples;
        PropertyChanged(kAudioUnitProperty_TailTime, kAudioUnitScope_Global, 0);
      }
    }
    const unsigned samples = _instrument->latency(_plugin->_plugin);
    if (samples != _lastLatency)
    {
      _lastLatency = samples;
      latency_changed();
    }
    const clap_output_events_t output{this, [](const clap_output_events_t *out,
                                               const clap_event_header_t *event) {
      auto &unit = *static_cast<WrapAsAUV2 *>(out->ctx);
      if (unit._queueToUI.full()) return false;
      if (event->type == CLAP_EVENT_PARAM_VALUE)
        unit.onPerformEdit(reinterpret_cast<const clap_event_param_value_t *>(event));
      else
      {
        const auto id = reinterpret_cast<const clap_event_param_gesture_t *>(event)->param_id;
        if (event->type == CLAP_EVENT_PARAM_GESTURE_BEGIN) unit.onBeginEdit(id);
        else unit.onEndEdit(id);
      }
      return true;
    }};
    _instrument->drain(_plugin->_plugin, &output);
  }
  if (!_initialized && _requestedFlush.exchange(false))
  {
    ClapWrapper::detail::shared::SpinLockGuard processGuard(_processLock);
    auto main = _plugin->AlwaysMainThread();
    flushParameters();
  }

  // Announce anything the flush just produced in this tick rather than the next.
  pushQueuedEventsToHost();
}

// The process adapter for the deactivated case: the real one lives between
// activateCLAP() and deactivateCLAP(), and this one is what SetParameter queues
// onto and flushParameters() flushes while the CLAP is inactive. Built on first
// use, and kept between flushes rather than built per call, the way the VST3
// wrapper builds its throwaway: a gesture the plugin opens in one deactivated
// flush and closes in the next has to find the same adapter, because that is
// where the open was recorded -- a close arriving at a fresh one is dropped, and
// the host stays armed on the parameter. activateCLAP() flushes and releases
// it. No audio is involved: a zero numMaxSamples skips the silent-stream
// buffers, and the plugin is handed no audio ports.
// Callers hold _processLock. Null when the plugin has no params extension,
// in which case there is nothing to queue and nothing to flush.
//
// Allocates on first use, so it must not be reached first from a render thread.
// It cannot be: deactivateCLAP() builds it as it drops the process adapter, so
// the restart window always has one ready, and the only other moment without a
// process adapter is before the first Initialize -- where the host is setting
// properties on an uninitialized unit from the main thread and no render exists
// to call ScheduleParameter at all.
Clap::AUv2::ProcessAdapter *WrapAsAUV2::ensureFlushAdapter()
{
  if (!_plugin || !_plugin->_ext._params) return nullptr;

  if (!_flushAdapter)
  {
    _flushAdapter = std::make_unique<Clap::AUv2::ProcessAdapter>();
    _flushAdapter->setupProcessing(Inputs(), Outputs(), _plugin->_plugin, _plugin->_ext._params, this,
                                   &_parametertree, this, 0, _midi_preferred_dialect,
                                   _midi_supported_dialects, 0, 0);
  }
  return _flushAdapter.get();
}

// Flushes the deactivated-case adapter: clap_plugin_params.flush() is
// [main-thread] exactly while the plugin is inactive. Callers check
// _initialized under _processLock.
void WrapAsAUV2::flushParameters()
{
  if (auto *flushAdapter = ensureFlushAdapter())
  {
    applyChanges(*flushAdapter);
    flushAdapter->flush();
  }
}

OSStatus WrapAsAUV2::SaveState(CFPropertyListRef *ptPList)
{
  if (!ptPList) return kAudioUnitErr_InvalidParameter;

  if (!_plugin) return kAudioUnitErr_Uninitialized;

  auto guarantee_mainthread = _plugin->AlwaysMainThread();

  if (!_plugin->_ext._state)
  {
    return AUBase::SaveState(ptPList);
  }
  else
  {
    Clap::StateMemento chunk;
    _plugin->_ext._state->save(_plugin->_plugin, chunk);

#if DICTIONARY_STREAM_FORMAT_JUCE
    auto err = ausdk::AUBase::SaveState(ptPList);
    if (err != noErr) return err;

    CFDataRef tData = CFDataCreate(0, (UInt8 *)chunk.data(), chunk.size());
    CFMutableDictionaryRef dict = (CFMutableDictionaryRef)*ptPList;

    CFDictionarySetValue(dict, CFSTR("jucePluginState"), tData);
    CFRelease(tData);
    chunk.clear();
#else
    CFDataRef tData = CFDataCreate(0, (UInt8 *)chunk.data(), chunk.size());
    const AudioComponentDescription desc = GetComponentDescription();

    auto dict = ausdk::Owned<CFMutableDictionaryRef>::from_create(CFDictionaryCreateMutable(
        nullptr, 0, &kCFTypeDictionaryKeyCallBacks, &kCFTypeDictionaryValueCallBacks));

    // first step -> save the version to the data ref
    SInt32 value = 0;  // kCurrentSavedStateVersion;

    AddNumToDictionary(*dict, CFSTR(kAUPresetVersionKey), value);

    // second step -> save the component type, subtype, manu to the data ref
    value = static_cast<SInt32>(desc.componentType);
    AddNumToDictionary(*dict, CFSTR(kAUPresetTypeKey), value);

    value = static_cast<SInt32>(desc.componentSubType);
    AddNumToDictionary(*dict, CFSTR(kAUPresetSubtypeKey), value);

    value = static_cast<SInt32>(desc.componentManufacturer);
    AddNumToDictionary(*dict, CFSTR(kAUPresetManufacturerKey), value);

    CFDictionarySetValue(*dict, CFSTR(kAUPresetDataKey), tData);
    CFRelease(tData);
    chunk.clear();

    // The name is the present preset's, as AUBase::SaveState writes it: the
    // factory preset the host or the plugin chose last, or the name of the
    // state restored last.
    AUPreset present{};
    if (DispatchGetProperty(kAudioUnitProperty_PresentPreset, kAudioUnitScope_Global, 0, &present) ==
            noErr &&
        present.presetName)
    {
      CFDictionarySetValue(*dict, CFSTR(kAUPresetNameKey), present.presetName);
      CFRelease(present.presetName);  // retained for the caller
    }

    *ptPList = static_cast<CFPropertyListRef>(dict.release());  // transfer ownership
#endif
  }

  return noErr;
}

OSStatus WrapAsAUV2::RestoreState(CFPropertyListRef plist)
{
  if (!plist || CFGetTypeID(plist) != CFDictionaryGetTypeID())
    return kAudioUnitErr_InvalidPropertyValue;

  if (!_plugin) return kAudioUnitErr_Uninitialized;

  auto guarantee_mainthread = _plugin->AlwaysMainThread();

  Loading loading(_load, Load::restore);
  if (!_plugin->_ext._state)
  {
    return AUBase::RestoreState(plist);
  }

  CFDictionaryRef tDict = CFDictionaryRef(plist);

  auto data = CFDictionaryGetValue(tDict, CFSTR(kAUPresetDataKey));
#if DICTIONARY_STREAM_FORMAT_JUCE
  if (auto legacy = CFDictionaryGetValue(tDict, CFSTR("jucePluginState"))) data = legacy;
#endif
  if (!data || CFGetTypeID(data) != CFDataGetTypeID()) return kAudioUnitErr_InvalidPropertyValue;
  auto bytes = static_cast<CFDataRef>(data);
  auto size = CFDataGetLength(bytes);
  if (size <= 0 || size > INT32_MAX) return kAudioUnitErr_InvalidPropertyValue;
  Clap::StateMemento chunk;
  chunk.setData(const_cast<UInt8 *>(CFDataGetBytePtr(bytes)), size);
  if (!_plugin->_ext._state->load(_plugin->_plugin, chunk))
    return kAudioUnitErr_InvalidPropertyValue;

  auto name = CFDictionaryGetValue(tDict, CFSTR(kAUPresetNameKey));
  auto title = name && CFGetTypeID(name) == CFStringGetTypeID()
                 ? static_cast<CFStringRef>(name) : CFSTR("Untitled");
  NewCustomPresetSet(AUPreset{-1, title});
  PropertyChanged(kAudioUnitProperty_PresentPreset, kAudioUnitScope_Global, 0);

  return noErr;
}

bool WrapAsAUV2::isEffectFacade()
{
  // Both scopes are placeholder-only (no CLAP audio ports behind them, yet an AU
  // element exists). PostConstructor only adds a placeholder input bus for effect
  // component types, so this identifies an effect (aufx) facade for a plugin that
  // declares no audio ports at all.
  return _inputPortCache.empty() && _outputPortCache.empty() && Inputs().GetNumberOfElements() > 0 &&
         Outputs().GetNumberOfElements() > 0;
}

bool WrapAsAUV2::ValidFormat(AudioUnitScope inScope, AudioUnitElement inElement,
                             const AudioStreamBasicDescription &inNewFormat)
{
  // Validate against the audio-port layout snapshotted at PostConstructor. We
  // must NOT scan the CLAP audio-ports extension here: hosts (e.g. Logic, auval)
  // call ValidFormat while the plugin is active, and CLAP only permits port
  // scanning while deactivated.
  if (inScope == kAudioUnitScope_Global)
  {
    return true;
  }

  const auto &cache = (inScope == kAudioUnitScope_Input) ? _inputPortCache : _outputPortCache;
  if (inElement >= cache.size())
  {
    // A placeholder silent bus (input or output) added in PostConstructor has no
    // CLAP port behind it. Only element 0 of a scope with no CLAP ports exists.
    if (!(cache.empty() && inElement == 0)) return false;

    // When BOTH scopes are placeholders the unit is an effect facade for a
    // plugin that declares no audio ports at all (see PostConstructor). Advertise
    // a fixed stereo layout and reject other channel counts, so auval / hosts
    // treat it as a plain stereo unit and don't init it into inconsistent
    // configurations. For a note device's lone silent output placeholder we stay
    // permissive so hosts may freely set the sample rate / channel count on that
    // unused bus (the channel count is all we gate here).
    if (isEffectFacade())
    {
      return inNewFormat.mChannelsPerFrame == kPlaceholderFacadeChannels;
    }
    return true;
  }

  if (inNewFormat.mChannelsPerFrame == cache[inElement].channelCount) return true;

  // Any bus additionally accepts a channel count that one of the probed
  // configurable-audio-ports layouts gives *that bus* — still validated against
  // the PostConstructor snapshots, never a live port scan. The matching
  // configuration is pushed into the plugin in activateCLAP
  // (applyConfigurationFromBusFormats), before it activates.
  //
  // Per bus, and not main busses only: a layout may move a sidechain along with
  // the main bus it belongs to, and a host configuring a track sets every bus.
  // Vetting the main ones alone meant advertising a mono layout and then
  // refusing mono on the sidechain that same layout had just moved.
  {
    // An alternate layout is accepted here on the promise that activateCLAP()
    // pushes it into the plugin before anything renders, and CLAP only allows
    // ports to be reconfigured while the plugin is deactivated. So once the AU
    // is initialized that promise cannot be kept: the only channel count still
    // valid is the one the ports actually have, which the equality above
    // already let through. A host wanting another layout has to uninitialize
    // first, which is the AU convention regardless.
    //
    // Accepting one anyway would be worse than refusing it. The AU element
    // would report a channel count the active plugin's port does not have, and
    // the process adapter - whose per-port pointer arrays were sized at
    // setupProcessing - would write past them on the next render. It is also
    // what auval tests: from an initialized 2/2 it sets the output to 1 and the
    // input to 3, and expects both to be turned away rather than to leave the
    // unit in a pair the plugin never advertised.
    if (IsInitialized()) return false;

    const bool isInput = (inScope == kAudioUnitScope_Input);
    for (const auto &caps : _channelCapsCache)
    {
      const auto &busses = isInput ? caps.inputBusChannels : caps.outputBusChannels;
      if (inElement < busses.size() && busses[inElement] == inNewFormat.mChannelsPerFrame) return true;
    }
  }
  return false;
}

OSStatus WrapAsAUV2::ChangeStreamFormat(AudioUnitScope inScope, AudioUnitElement inElement,
                                        const AudioStreamBasicDescription &inPrevFormat,
                                        const AudioStreamBasicDescription &inNewFormat)
{
  // LOGINFO("ChangedStreamFormat called {} {}", inScope, inNewFormat.mChannelsPerFrame);
  auto res = ausdk::AUBase::ChangeStreamFormat(inScope, inElement, inPrevFormat, inNewFormat);

  return res;
}

UInt32 WrapAsAUV2::SupportedNumChannels(const AUChannelInfo **outInfo)
{
  // Built from the PostConstructor snapshot rather than a live port scan (see
  // ValidFormat) so this is safe to call while the plugin is active.
  if (cinfo.empty() && !_channelCapsCache.empty())
  {
    // The PostConstructor probe found the plugin's accepted main-bus layouts
    // through clap.configurable-audio-ports: advertise exactly those (the
    // matching one is applied in activateCLAP once the host settles on it).
    // One entry per main-bus pair. The probe records a layout per *shape* it
    // got accepted, so the same pair can appear twice -- once with the non-main
    // busses left alone and once with them moved along -- and AUChannelInfo has
    // no way to say that, nor any need to: it describes main busses only.
    for (const auto &caps : _channelCapsCache)
    {
      auto const already =
          std::any_of(cinfo.begin(), cinfo.end(),
                      [&caps](const AUChannelInfo &seen)
                      {
                        return seen.inChannels == static_cast<SInt16>(caps.inputChannels) &&
                               seen.outChannels == static_cast<SInt16>(caps.outputChannels);
                      });
      if (already) continue;

      cinfo.emplace_back();
      cinfo.back().inChannels = static_cast<SInt16>(caps.inputChannels);
      cinfo.back().outChannels = static_cast<SInt16>(caps.outputChannels);
    }
  }
  else if (cinfo.empty() && isEffectFacade())
  {
    // No CLAP audio ports at all: advertise the fixed stereo in/out layout of the
    // placeholder busses so auval / hosts treat this as a plain stereo unit.
    cinfo.emplace_back();
    cinfo.back().inChannels = kPlaceholderFacadeChannels;
    cinfo.back().outChannels = kPlaceholderFacadeChannels;
  }
  else if (cinfo.empty() && !_outputPortCache.empty())
  {
    std::set<int> inSets, outSets;

    bool hasInMain{false};
    for (const auto &p : _inputPortCache)
    {
      inSets.insert(p.channelCount);
      hasInMain |= p.isMain;
    }
    if (!hasInMain) inSets.insert(0);

    bool hasOutMain{false};
    for (const auto &p : _outputPortCache)
    {
      outSets.insert(p.channelCount);
      hasOutMain |= p.isMain;
    }
    if (!hasOutMain) outSets.insert(0);

    cinfo.clear();

    for (auto &iv : inSets)
    {
      for (auto &ov : outSets)
      {
        cinfo.emplace_back();
        cinfo.back().inChannels = iv;
        cinfo.back().outChannels = ov;
      }
    }
  }

  if (!outInfo) return (UInt32)cinfo.size();

  *outInfo = cinfo.data();
  return (UInt32)cinfo.size();
}

void WrapAsAUV2::PostConstructor()
{
  Base::PostConstructor();

  if (_plugin->_ext._audioports)
  {
    auto ap = _plugin->_ext._audioports;
    auto pl = _plugin->_plugin;

    auto numAudioInputs = ap->count(pl, true);
    auto numAudioOutputs = ap->count(pl, false);

    SetNumberOfElements(kAudioUnitScope_Input, numAudioInputs);
    Inputs().SetNumberOfElements(numAudioInputs);
    for (int i = 0; i < numAudioInputs; ++i)
    {
      clap_audio_port_info inf;
      ap->get(pl, i, true, &inf);
      _inputPortCache.push_back({inf.channel_count, (inf.flags & CLAP_AUDIO_PORT_IS_MAIN) != 0});
      // SetNumberOfElements resets the bus, reapply the configuration.
      addInputBus(i, &inf);

      /*
      AudioChannelLayout layout;
      layout.mNumberChannelDescriptions = 1;
      layout.mChannelLayoutTag = kAudioChannelLayoutTag_Stereo;
      memset(&layout, 0, sizeof(layout));
      Inputs().GetIOElement(i)->SetAudioChannelLayout(layout);
      */
    }

    SetNumberOfElements(kAudioUnitScope_Output, numAudioOutputs);
    Outputs().SetNumberOfElements(numAudioOutputs);
    for (int i = 0; i < numAudioOutputs; ++i)
    {
      clap_audio_port_info inf;
      ap->get(pl, i, false, &inf);
      _outputPortCache.push_back({inf.channel_count, (inf.flags & CLAP_AUDIO_PORT_IS_MAIN) != 0});
      // SetNumberOfElements resets the bus, reapply the configuration.
      addOutputBus(i, &inf);

      /*
      AudioChannelLayout layout;
      memset(&layout, 0, sizeof(layout));
      layout.mNumberChannelDescriptions = 1;
      layout.mChannelLayoutTag = kAudioChannelLayoutTag_Stereo;
      Outputs().GetIOElement(i)->SetAudioChannelLayout(layout);
      */
    }
    LOGINFO("[clap-wrapper] PostConstructor: Ins={} Outs={}", numAudioInputs, numAudioOutputs);
  }

  // Probe the plugin's alternate main-bus layouts through
  // clap.configurable-audio-ports — the wrapper's only source of alternate
  // layouts, mirroring the VST3 wrapper's setBusArrangements. The plugin is
  // deactivated here, which is the state can_apply_configuration requires;
  // like the port scan above, the result is snapshotted and never queried
  // live afterwards. Every accepted pair is advertised through
  // SupportedNumChannels, accepted by ValidFormat, and applied in
  // activateCLAP once the host has settled on formats.
  // Gated on having output ports like the port-derived cross-product in
  // SupportedNumChannels: an input-only plugin renders through the
  // placeholder output element, and a probed pair would contradict that by
  // advertising 0 output channels.
  if (_plugin->_ext._configurable_audio_ports && !_outputPortCache.empty())
  {
    bool hasMainIn = false, hasMainOut = false;
    uint32_t currentIn = 0, currentOut = 0;
    for (const auto &port : _inputPortCache)
      if (port.isMain)
      {
        hasMainIn = true;
        currentIn = port.channelCount;
        break;
      }
    for (const auto &port : _outputPortCache)
      if (port.isMain)
      {
        hasMainOut = true;
        currentOut = port.channelCount;
        break;
      }

    // The probe varies only the main ports, and an AUChannelInfo pair can
    // only describe the main busses. A scope that has ports but none marked
    // main - a sidechain-only input, or a plugin that never sets
    // CLAP_AUDIO_PORT_IS_MAIN at all - can be neither varied nor described:
    // a probed pair would advertise 0 channels for a scope that does take
    // audio. Leave the cache empty in that case, which keeps the pre-probe
    // behaviour: SupportedNumChannels falls back to the port-derived
    // cross-product and ValidFormat pins every bus to its port's count.
    if ((_inputPortCache.empty() || hasMainIn) && (_outputPortCache.empty() || hasMainOut))
    {
      // The active layout is advertised unconditionally, whatever its
      // width: the grid below only *adds* alternates, so kMaxProbedChannels
      // never hides the plugin's own configuration (a 16-channel main
      // output stays advertised even though the grid stops at 8).
      _channelCapsCache.push_back({currentIn, currentOut});
      recordBusChannelCounts(_channelCapsCache.back());

      // A scope without any ports contributes the fixed count 0.
      const uint32_t minIn = currentIn ? 1 : 0, maxIn = currentIn ? kMaxProbedChannels : 0;
      const uint32_t minOut = currentOut ? 1 : 0, maxOut = currentOut ? kMaxProbedChannels : 0;

      // Each candidate is applied rather than merely asked about: only
      // apply_configuration says what the ports became, and ValidFormat has to
      // know that for every bus, not just the main ones. The plugin is put
      // back afterwards.
      bool moved = false;
      for (uint32_t in = minIn; in <= maxIn; ++in)
      {
        for (uint32_t out = minOut; out <= maxOut; ++out)
        {
          if (in == currentIn && out == currentOut) continue;  // seeded above

          // Two shapes per candidate, because a plugin may accept both and a
          // host will ask for either. The first leaves every non-main port
          // where it is, which is what a host that only moves the main busses
          // sends; the second takes them along, which is what a host
          // configuring a whole track sends. A plugin whose side chain must
          // match its main bus accepts only the second, one whose side chain is
          // fixed only the first, and one that can do both gets both recorded
          // -- ValidFormat admits a bus width that *any* recorded layout gives
          // that bus, so offering only one of the two is what makes a host's
          // perfectly reasonable request come back as
          // kAudioUnitErr_FormatNotSupported.
          for (uint32_t nonMain : {uint32_t{0}, in})
          {
            auto requests = mainBusConfigurationRequests(in, out, nonMain);
            const auto size = static_cast<uint32_t>(requests.size());
            auto *cap = _plugin->_ext._configurable_audio_ports;
            if (!cap->can_apply_configuration(_plugin->_plugin, requests.data(), size)) continue;
            if (!cap->apply_configuration(_plugin->_plugin, requests.data(), size)) continue;

            moved = true;
            _channelCapsCache.push_back({in, out});
            recordBusChannelCounts(_channelCapsCache.back());
          }
        }
      }

      if (moved)
      {
        // mainBusConfigurationRequests reads the port caches, which the probe
        // does not touch, so this is the request set that produced the active
        // layout. If it will not go back the caches have to be made to
        // describe whatever the ports now are -- they are the wrapper's only
        // record of the live layout, and one that lied about it would make
        // every format the host set look like it already matched, so nothing
        // would ever be pushed.
        auto restore = mainBusConfigurationRequests(currentIn, currentOut);
        if (!_plugin->_ext._configurable_audio_ports->apply_configuration(
                _plugin->_plugin, restore.data(), static_cast<uint32_t>(restore.size())))
        {
          LOGINFO("[clap-wrapper] PostConstructor: could not restore the {}/{} layout", currentIn,
                  currentOut);
          refreshPortCachesAndBusses();
        }
      }
      LOGINFO("[clap-wrapper] PostConstructor: {} probed channel layouts", _channelCapsCache.size());
    }
    else
    {
      LOGINFO(
          "[clap-wrapper] PostConstructor: not probing channel layouts, a scope has ports but no "
          "main port");
    }
  }

  // A plugin can legitimately declare no audio output ports (a note effect such
  // as an arpeggiator, or a plugin with no audio-ports extension at all). The AU
  // model — and auval / Logic — still require at least one audio output element
  // to exist, otherwise Initialize fails with kAudioUnitErr_InvalidElement.
  // Present a placeholder silent output bus in that case; the CLAP is still told
  // its true (zero) audio-port count during processing, so no buffers are handed
  // to the plugin that it did not declare.
  if (Outputs().GetNumberOfElements() == 0)
  {
    SetNumberOfElements(kAudioUnitScope_Output, 1);
    Outputs().SetNumberOfElements(1);
    Outputs().GetElement(0)->SetName(CFSTR("Output"));
    LOGINFO("[clap-wrapper] PostConstructor: added placeholder silent output bus");
  }

  // Symmetric case for inputs: an effect with no audio input ports is not a valid
  // AudioUnit — auval / Logic require an input element on which a format can be
  // set, and reject the unit otherwise (e.g. a utility plugin that declares
  // clap.audio-ports but reports zero ports in both directions). Present a
  // placeholder silent input bus in that case. This must only be done for effect
  // component types (aufx / aumf): instruments and generators (aumu) and note
  // effects (aumi) legitimately have no audio input, and the AU type — not the
  // presence of note ports — is what hosts key on (a generator has neither audio
  // nor note input). As with the output, the CLAP is still told its true (zero)
  // input-port count during processing, so no input buffers are handed to a
  // plugin that did not declare them.
  const auto auType = GetComponentDescription().componentType;
  const bool isEffectType = (auType == kAudioUnitType_Effect) || (auType == kAudioUnitType_MusicEffect);
  if (isEffectType && Inputs().GetNumberOfElements() == 0)
  {
    SetNumberOfElements(kAudioUnitScope_Input, 1);
    Inputs().SetNumberOfElements(1);
    Inputs().GetElement(0)->SetName(CFSTR("Input"));
    LOGINFO("[clap-wrapper] PostConstructor: added placeholder silent input bus");
  }
}

UInt32 WrapAsAUV2::GetAudioChannelLayout(AudioUnitScope scope, AudioUnitElement element,
                                         AudioChannelLayout *outLayoutPtr, bool &outWritable)
{
  // TODO: This is never called so the layout is never found
  return Base::GetAudioChannelLayout(scope, element, outLayoutPtr, outWritable);
}

void WrapAsAUV2::send(const Clap::AUv2::clap_multi_event_t &event)
{
  // port index maps back to MIDI out
  auto type = event.header.type;
  switch (type)
  {
    case CLAP_EVENT_NOTE_ON:
    {
      auto portid = event.note.port_index;
      for (auto &i : _midi_outports)
      {
        if (i->_info.id == portid)
        {
          i->addNoteOn(event.note.channel, event.note.key, event.note.velocity * 127.f);
          break;
        }
      }
    }
    break;
    case CLAP_EVENT_NOTE_OFF:
    {
      auto portid = event.note.port_index;
      for (auto &i : _midi_outports)
      {
        if (i->_info.id == portid)
        {
          i->addNoteOff(event.note.channel, event.note.key, event.note.velocity * 127.f);
          break;
        }
      }
    }
    break;
    case CLAP_EVENT_MIDI:
    {
      auto portid = event.midi.port_index;
      for (auto &i : _midi_outports)
      {
        if (i->_info.id == portid)
        {
          i->addMIDI3Byte(event.midi.data);
          break;
        }
      }
    }
    break;
    case CLAP_EVENT_NOTE_EXPRESSION:
    {
      // Pressure maps to poly/channel aftertouch and tuning to pitch bend;
      // expressions MIDI 1.0 cannot represent (volume/pan/vibrato/…) are dropped.
      uint8_t bytes[3];
      if (ClapWrapper::detail::shared::noteExpressionToMidi1(event.noteexpression, bytes) > 0)
      {
        auto portid = event.noteexpression.port_index;
        for (auto &i : _midi_outports)
        {
          if (i->_info.id == portid)
          {
            i->addMIDI3Byte(bytes);
            break;
          }
        }
      }
    }
    break;
    case CLAP_EVENT_MIDI_SYSEX:
    {
      const auto &sx = event.sysex;
      auto portid = sx.port_index;
      for (auto &i : _midi_outports)
      {
        if (i->_info.id == portid)
        {
          i->addSysEx(sx.buffer, sx.size);
          break;
        }
      }
    }
    break;
    case CLAP_EVENT_MIDI2:
    {
      // A plugin emitting raw UMP is rare. Down-convert MIDI 2.0 channel-voice
      // to MIDI 1.0 and route through the normal output; this works for both the
      // legacy callback and the UMP EventList path (which the framework then
      // up-converts to the host's negotiated protocol).
      uint8_t bytes[3];
      if (ClapWrapper::detail::shared::midi2ChannelVoiceToMidi1(event.midi2.data, bytes) > 0)
      {
        auto portid = event.midi2.port_index;
        for (auto &i : _midi_outports)
        {
          if (i->_info.id == portid)
          {
            i->addMIDI3Byte(bytes);
            break;
          }
        }
      }
    }
    break;
  }
}

}  // namespace free_audio::auv2_wrapper
