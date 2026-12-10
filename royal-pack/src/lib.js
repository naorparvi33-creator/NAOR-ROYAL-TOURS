// The engine: three.js (r187) and its add-ons, bundled into one file so the game works offline and with a strict CSP.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as PP from 'postprocessing';
import { N8AOPostPass } from 'n8ao';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
window.THREE = THREE;
window.RPLIB = { GLTFLoader, PP, N8AOPostPass, mergeGeometries };
