declare global {
	namespace App {
		interface Locals {
			site: 'main' | 'jishou';
			isJishouHost: boolean;
			auth: any;
			jsqAuth: any;
		}
	}
}

export {};
