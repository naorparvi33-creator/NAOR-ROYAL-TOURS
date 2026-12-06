// The engine: three.js (r187) and its add-ons, bundled into one file so the game works offline and with a strict CSP.
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as PP from 'postprocessing';
import { N8AOPostPass } from 'n8ao';
window.THREE = THREE;
window.RPLIB = { HDRLoader, GLTFLoader, PP, N8AOPostPass };
