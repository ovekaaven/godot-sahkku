import { Time } from "godot";

if ((globalThis as any).performance === undefined) {
    (globalThis as any).performance = {
        now: () => Time.get_ticks_usec() / 1000.0
    };
}
