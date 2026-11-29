import {
	AudioStreamPlaybackPolyphonic,
	AudioStreamPlayer,
	AudioStreamPolyphonic,
	PropertyHint,
    randi_range,
	ResourceLoader,
	Variant
} from "godot";
import { Export } from "godot.annotations";
import AudioLibrary from "./audio_library";
import Settings from "./settings";

export default class AudioPlayer extends AudioStreamPlayer {
	@Export(Variant.Type.TYPE_OBJECT, {
		hint: PropertyHint.PROPERTY_HINT_RESOURCE_TYPE,
		hintString: "AudioLibrary"
	})
	library!: AudioLibrary;
	variations: Map<string, number> = new Map();

	override _ready(): void {
		if (this.library == null) {
			this.library = new AudioLibrary();
			this.load_sounds();
		}

		this.count_variations();

		this.stream = new AudioStreamPolyphonic();
		this.play();
	}

	load_sounds(): void {
		const path = "res://Assets/Audio/";
		const files = ResourceLoader.list_directory(path);
		for (let i = 0; i < files.size(); i++) {
			const name = files.get(i);
			if (name.endsWith(".wav")) {
				const basename = name.substring(0, name.length - 4);
				this.library.sounds.set(basename, ResourceLoader.load(path + name));
			}
		}
	}

	count_variations(): void {
		const keys = this.library.sounds.keys();
		for (let i = 0; i < keys.size(); i++) {
			const key = keys.get(i);
			const match = key.match(/^(.*?)(\d+)$/);
			if (match) {
				const [, name, number] = match;
				const newNumber = Number(number);
				const oldNumber = this.variations.get(name);
				if (oldNumber === undefined || oldNumber < newNumber) {
					this.variations.set(name, newNumber);
				}
			}
		}
	}

	play_sound(name: string): void {
        if (!Settings.instance.enableSound) return;
		const audio_stream = this.library.sounds.get(name);
		const playback = this.get_stream_playback() as AudioStreamPlaybackPolyphonic;
		playback.play_stream(audio_stream);
	}

	play_random_sound(name: string): void {
        if (!Settings.instance.enableSound) return;
		const variations = this.variations.get(name);
		if (variations === undefined) return;
		this.play_sound(name + randi_range(1, variations).toString());
	}
}
