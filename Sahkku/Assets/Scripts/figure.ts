import {
    BaseMaterial3D, CollisionObject3D, GeometryInstance3D, ResourceLoader, Vector3
} from "godot";
import { Piece } from "sahkku";

export default class Figure extends CollisionObject3D {
    piece: Piece | null = null;
    alive: boolean = true;
    captured: boolean = false;

    override _ready() {
        this.input_ray_pickable = false;
    }

    override _process(delta: number): void {
	}

    get_mesh(): GeometryInstance3D {
        return this.get_child(0) as GeometryInstance3D;
    }

    selectable(enable: boolean): void {
        const mesh = this.get_mesh();
        if (enable) {
            mesh.material_overlay = ResourceLoader.load(
                "res://Assets/Materials/SelectOverlay.tres") as BaseMaterial3D;
        } else {
            mesh.material_overlay = null;
        }
        this.input_ray_pickable = enable;
    }

    select(enable: boolean): void {
        this.position = new Vector3(this.position.x, enable ? 1.0 : 0.0, this.position.z);
    }
}
