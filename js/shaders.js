/* GLSL source. Kept in a .js file so the game runs by double-clicking index.html
   (browsers block loading separate .glsl files from file://). */
'use strict';
const VERTEX_SHADER = `
  attribute vec2 a_position;
  uniform vec2 u_translation;
  uniform float u_rotation;   // radians
  uniform vec2 u_scale;
  varying vec2 v_local;
  void main() {
    vec2 s = a_position * u_scale;                        // 1. scale
    float c = cos(u_rotation), n = sin(u_rotation);
    vec2 r = vec2(s.x * c - s.y * n, s.x * n + s.y * c);  // 2. rotate
    gl_Position = vec4(r + u_translation, 0.0, 1.0);      // 3. translate
    v_local = r + u_translation;
  }
`;
const FRAGMENT_SHADER = `
  precision mediump float;
  uniform vec4 u_color;
  uniform float u_energy;     // activation wave, 0 to 1
  varying vec2 v_local;
  void main() {
    float wave = 1.0 - smoothstep(0.0, 0.12, abs(length(v_local) - u_energy * 1.5));
    float on = step(0.001, u_energy);
    gl_FragColor = vec4(u_color.rgb + wave * on * 0.5, u_color.a);
  }
`;
