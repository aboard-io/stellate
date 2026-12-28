// Whose word it takes before another maker's code runs here (docs/PLUGIN-HOSTING.md 9). A song may be anybody's, and names
// plug-ins; which programs of this Mac those are, this Mac's own files say, and the person at it says whether they may run. What
// is agreed to is one program as it is now (where it is, and its files' dates and sizes), so another that calls itself the
// same, or the same one changed, is another question; and what it is to be set to, if that was not made here: a state is a file
// for the plug-in to read, and may be written to do it harm.
// The question is the app's own, never the page's: a script could answer that one
#pragma once
#include "../stellate88/ExternalNode.h"
#include <condition_variable>
#include <functional>
#include <map>
#include <memory>
#include <mutex>
#include <set>
#include <string>
#include <vector>

namespace s88::host {

struct PluginProgram { // one of this Mac's, by its own files: nothing here is a song's word
    PluginFormat format = PluginFormat::None;
    std::string what;                    // its bundle's path, or an Audio Unit's id
    std::string stamp;                   // which one it is just now: PluginScanner.h's
    std::string name, maker, place;      // place: for people to read
};

class PluginConsent {
public:
    struct Wish { // what a song would have run
        std::string pluginId, stateRef;
        PluginFormat format = PluginFormat::None;
        std::vector<PluginProgram> programs; // more than one: several here have the name it gives, and each would be opened to see
    };
    struct Line { PluginProgram program; bool changed = false, settings = false; }; // changed: another was agreed to in its place; settings: from elsewhere
    struct Question {
        std::string song;                 // its name; empty: a plug-in that was chosen here, for no song in particular
        std::vector<Line> plugins;        // every one that would run
    };
    enum class Word { Yes, Asked, No };

    explicit PluginConsent(std::string file); // what was agreed to is kept in it
    // Puts the question, and answers when it has one, from any thread. Without it nobody can agree, and nothing opens
    std::function<void(const Question&, std::function<void(bool)>)> ask;

    // The song that is here now, as often as one likes: what it wants that has no answer yet is asked about, in one question
    void look(const std::string& song, const std::string& name, const std::vector<Wish>& wishes);
    Word of(const std::string& song, const Wish& w) const;
    // The same, and waits until all of it has an answer: not for the message thread
    bool agreed(const std::string& song, const std::string& name, const std::vector<Wish>& wishes);
    bool may(const Wish& w) const;      // for whatever song: just before one is opened
    void again(const std::string& song); // somebody who said no wants to be asked once more

    bool mayChoose(const PluginProgram& p); // waits for the answer: not for the message thread
    void trust(const PluginProgram& p);     // it was chosen here, and ran
    bool trusts(const PluginProgram& p) const;
    void made(const std::string& pluginId, PluginFormat f, const std::string& stateRef); // a plug-in here gave this state itself
    void close();                           // nobody is there to answer any more

private:
    struct Asked { std::map<std::string, std::string> programs; std::set<std::string> states; };
    static std::string stateOf(const Wish& w);
    bool open(const Wish& w, Asked& out, std::vector<Line>* lines) const; // what of it has no yes
    void answered(const std::string& song, const Asked& what, bool yes);
    void save() const;
    void keepState(const std::string& key);

    std::string path;
    mutable std::mutex mu;
    std::condition_variable said;
    std::map<std::string, std::string> trusted; // by a program's place: its stamp
    std::set<std::string> states;               // made here, or agreed to
    std::map<std::string, Asked> asking, refused; // by song
    bool closed = false;
    // (an answer may come when there is nobody left to have it)
    struct Ear { std::mutex mu; PluginConsent* us = nullptr; };
    std::shared_ptr<Ear> ear = std::make_shared<Ear>();

public:
    ~PluginConsent();
    PluginConsent(const PluginConsent&) = delete;
    PluginConsent& operator=(const PluginConsent&) = delete;
};

// The question in words. A song's name is anybody's: it stays on one line, in marks, and short. list: a paragraph for each that would
// run, all of them: what it is, whose, where, and what is new about it
struct PluginQuestionWords { std::string title, about, list, no; };
PluginQuestionWords wordsOf(const PluginConsent::Question& q);

} // namespace s88::host
