// The page polls the scope and meters on the main thread.
struct Page {
    Core &proc;
    std::vector<float> seen;
    std::vector<uint8_t> tapPackBuf;
    Json answer(const Json &a) {
        const auto cmd = a[0].str();
        const auto text = [&](int i) { return a[i].str(); };
        const auto num = [&](int i, double d) { return a[i].num(d); };
        const auto stands = [&] {
            auto v = Json::array();
            for (auto p : proc.params)
                v.push(double(p->get()));
            return v;
        };
        if (cmd == "look") { // (30 times a second: where the knobs stand is said when one of them has moved)
            auto o = Json::object();
            bool moved = seen.size() != proc.params.size();
            seen.resize(proc.params.size());
            for (size_t k = 0; k < seen.size(); ++k)
                if (const float v = proc.params[k]->get(); v != seen[k] || moved) {
                    seen[k] = v;
                    moved = true;
                }
            if (moved)
                o.set("p", stands());
            o.set("program", proc.program.load());
            o.set("changes", proc.changes.load());
            if (proc.studio && proc.is.id == "surgical-eq") {
                o.set("rate", proc.getSampleRate());
                const auto st = proc.studio->engine().status();
                if (st.insertNowCount > 0) {
                    const auto &now = st.insertNow[0];
                    auto row = Json::array();
                    row.push(now.track);
                    row.push(now.slot);
                    row.push(double(now.mix));
                    for (int i = 0; i < now.count; ++i)
                        row.push(double(now.p[i]));
                    o.set("row", row);
                }
            }
            o.set("loud", double(proc.loud.load()));
            o.set("hold", proc.holding.load());
            return o;
        }
        if (cmd == "open") {
            auto o = Json::object();
            seen.clear();
            o.set("map", (proc.mapText()));
            o.set("song", (proc.songText()));
            o.set("doc", (proc.docText()));
            o.set("changes", proc.changes.load());
            o.set("p", stands());
            o.set("program", proc.program.load());
            return o;
        }
        if (cmd == "grip") {
            proc.grip(size_t(num(1, 0)), num(2, 0) != 0);
            return true;
        }
        if (cmd == "turn") {
            proc.turn(int(num(3, -1)), size_t(num(1, 0)), float(num(2, 0)));
            return true;
        }
        if (cmd == "preset") {
            proc.pick(std::clamp(int(num(1, 0)), 0, proc.getNumPrograms() - 1));
            return true;
        }
        if (cmd == "change") {
            const auto json = [&](int i) {
                const std::string t = text(i);
                return t.empty() ? Json() : Json::parse(t);
            };
            return proc.change(int(num(1, -1)), json(2), text(3), text(4), json(5), json(6));
        }
        if (cmd == "note") {
            proc.note(int(num(1, 60)), int(num(2, 0)));
            return true;
        }
        if (cmd == "hold") {
            proc.hold(num(1, 0) != 0);
            return true;
        }
        if (cmd == "status")
            return (proc.status());
        if (cmd == "insertListen" && proc.studio && proc.is.effect()) {
            const int mode = std::clamp(int(num(1, 0)), 0, 9);
            return proc.studio->command({s88::Command::InsertListen, 0, 0, 0, mode});
        }
        if (cmd == "tapWatch") {
            auto o = Json::object();
            if (!proc.studio) {
                o.set("id", -1);
                o.set("error", "This plug-in has no audio engine taps.");
                return o;
            }
            const s88::TapPlace pl{uint8_t(std::clamp(int(num(1, 3)), 0, 3)), int8_t(num(2, 0)),
                                   int8_t(num(3, -1))};
            const s88::TapKind kd = s88::TapKind(std::clamp(int(num(4, 0)), 0, s88::TAP_KINDS - 1));
            std::string err;
            const int id = proc.studio->engine().taps().watch(pl, kd, &err);
            o.set("id", id);
            if (!err.empty())
                o.set("error", (err));
            return o;
        }
        if (cmd == "tapStop") {
            if (!proc.studio)
                return false;
            return proc.studio->engine().taps().stop(int(num(1, -1)));
        }
        if (cmd == "tapPoll") {
            if (!proc.studio)
                return std::string();
            proc.studio->engine().taps().packAll(tapPackBuf);
            return tapPackBuf.empty() ? std::string() : native::encode(tapPackBuf.data(), tapPackBuf.size());
        }
        if (cmd == "heard") { // (the last N samples of each side, as bytes)
            const int n = std::clamp(int(num(1, 1024)), 64, Core::SCOPE / 2),
                      side = std::clamp(int(num(2, 0)), 0, 2); // (2: the two together)
            const uint32_t end = proc.heardAt.load(std::memory_order_acquire);
            std::vector<char> b(size_t(n) * 2);
            for (int i = 0; i < n; ++i) {
                const size_t at = (end - uint32_t(n - i)) % Core::SCOPE;
                const float x = side == 2 ? (proc.heard[0][at] + proc.heard[1][at]) * 0.5f
                                          : proc.heard[size_t(side)][at].load();
                const auto v = int16_t(std::clamp(x, -1.f, 1.f) * 32767.f);
                std::memcpy(static_cast<char *>(b.data()) + i * 2, &v, 2);
            }
            return native::encode(b.data(), b.size());
        }
        if (proc.west) { // (the paper page's own words: ui/west-distributor.js)
            if (cmd == "wdGetState")
                return (proc.west->stateJson());
            if (cmd == "wdSetState") {
                std::istringstream words(text(3));
                std::vector<std::string> keys;
                for (std::string word; words >> word;)
                    keys.push_back(word);
                return proc.setWest(int(num(2, -1)), text(1), keys);
            }
            if (cmd == "wdPower") {
                proc.west->setPower(num(1, 0) != 0);
                return true;
            }
            if (cmd == "wdStrike") {
                proc.west->setPower(true);
                proc.west->strikeChannel(int(num(1, 0)), int(num(2, -1)));
                return true;
            }
            if (cmd == "wdNote") {
                proc.west->setPower(true);
                proc.west->noteOn(int(num(1, 48)), float(num(2, 0.85)));
                return true;
            }
            if (cmd == "wdTelemetry")
                return (proc.west->telemetryJson());
        }
        return {};
    }
};
