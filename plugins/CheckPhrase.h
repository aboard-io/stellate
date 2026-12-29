// Use exactly the same stimulus in the local processor and the wrapped host.
/** SECONDS of it: a phrase for an instrument, a chord of saws broken off half way for an effect (or silence) */
Sound render(juce::AudioProcessor& p, double seconds, bool effect, bool quiet = false, Sound* fed = nullptr) {
    const int n = int(seconds * RATE) / BLOCK * BLOCK;
    Sound out(2, n), block(2, BLOCK);
    if (fed) fed->setSize(2, n);
    static const int notes[] = { 36, 48, 55, 60 };
    for (int at = 0; at < n; at += BLOCK) {
        block.clear();
        juce::MidiBuffer midi;
        if (effect && !quiet) for (int i = 0; i < BLOCK; ++i) {
            const double t = double(at + i) / RATE, gate = t < seconds * 0.5 ? std::min(1., std::fmod(t, 0.5) < 0.3 ? 1. : 0.) : 0;
            double v = 0; for (double f : { 110., 164.8, 277.2 }) v += std::fmod(t * f, 1.) * 2 - 1;
            block.setSample(0, i, float(v * gate * 0.08)); block.setSample(1, i, float(v * gate * 0.07));
        }
        const bool drums = p.getName().endsWith("Machine"); // (sixteen pads, one after another; or four notes, the last struck hard)
        if (!effect && !quiet) for (int k = 0; k < (drums ? 16 : 4); ++k) {
            const double when = 0.02 + (drums ? 0.1 : 0.3) * k; const int note = drums ? 36 + k : notes[k];
            const int on = int(when * RATE), off = int((when + 0.5) * RATE);
            if (on >= at && on < at + BLOCK) midi.addEvent(juce::MidiMessage::noteOn(1, note, juce::uint8(k % 4 == 3 ? 124 : 96)), on - at);
            if (off >= at && off < at + BLOCK) midi.addEvent(juce::MidiMessage::noteOff(1, note), off - at);
        }
        if (fed) for (int c = 0; c < 2; ++c) fed->copyFrom(c, at, block, c, 0, BLOCK);
        p.processBlock(block, midi);
        for (int c = 0; c < 2; ++c) out.copyFrom(c, at, block, c, 0, BLOCK);
    }
    return out;
}

bool writeFloats(juce::File folder, juce::String name, int index, const Sound& sound) {
    // Compare the float samples before conversion or dither, left channel first.
    auto file = folder.getChildFile(name + " " + juce::String(index + 1) + ".f32");
    juce::MemoryBlock samples;
    for (int ch = 0; ch < sound.getNumChannels(); ++ch)
        samples.append(sound.getReadPointer(ch), size_t(sound.getNumSamples()) * sizeof(float));
    return file.replaceWithData(samples.getData(), samples.getSize());
}
