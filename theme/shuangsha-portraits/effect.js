"use strict";

const ASSET_ROOT = "__WAIGUAN_EFFECT_URL__/shuangsha-portraits/";
const TIMELINE = '[data-app-shell-active-page="true"] [data-app-action-timeline-scroll]';
const COMPOSER = '[data-codex-composer-root][data-composer-placement="thread"]';
const STATUS = ".wf-compact-activity";
const FLASH_LENGTH = 1120;
const QUESTION_PERIOD = 3300;
const IDLE_GLOW = .30;
const FOCUSED_WIND_INTERVAL = 62;
const UNFOCUSED_WIND_INTERVAL = 78;
const PORTRAITS = [
  { name: "white", image: "white-cross-sword.png", crown: .027, color: "138,218,255",
    edge: [[0.066,0.445],[0.15,0.4297],[0.26,0.4087],[0.346,0.3928],null,[0.451,0.373],[0.55,0.3555],[0.6,0.3451],[0.65,0.3338]], emitter: [0.713,0.3196] },
  { name: "black", image: "black.png", crown: .084, color: "255,182,87",
    // Centerline of the gold inlay in the 887 × 1774 source image.
    edge: [[235,139],[260,126],[290,112],[320,100.5],[350,90.5],[380,82],[410,74.5],[440,68],
      [470,62.5],[500,59.5],[530,56.5],[555,56],[580,58],[605,61.5],[630,66.5],[650,69.5],[675,74]]
      .map(([x, y]) => [x / 887, y / 1774]),
    flowRipple: 0, emitter: [.905, .090] },
];

// The three channels are cut along the original hair, zip and shirt hem.
const MOTION_LAYERS = {
  white: {
    hair: [[0,0],[610,0],[614,287],[592,325],[571,343],[519,365],[495,350],[491,306],
      [518,298],[537,276],[553,241],[557,216],[537,208],[513,210],[479,217],[452,210],
      [430,221],[421,243],[416,277],[407,317],[387,320],[355,313],[313,309],[275,315],
      [252,343],[251,379],[229,417],[209,453],[175,477],[139,515],[106,554],[0,554]],
    hoodie: [[101,523],[148,473],[208,453],[235,409],[250,364],[258,328],[290,305],[347,303],
      [404,322],[456,352],[498,349],[541,327],[576,341],[619,378],[671,406],[725,383],
      [790,391],[849,420],[852,524],[815,570],[737,611],[642,612],[646,674],[675,767],
      [699,835],[684,939],[645,947],[619,920],[416,932],[382,927],[369,909],[301,913],
      [247,930],[215,974],[186,937],[168,850],[191,769],[202,714],[122,720],[77,692],[67,621]],
    shirt: [[406,346],[442,360],[478,360],[512,364],[539,392],[556,435],[568,488],
      [574,565],[586,636],[595,704],[611,792],[631,874],[650,956],[653,970],[596,970],
      [552,979],[488,981],[416,969],[347,958],[281,938],[255,923],[270,915],[315,908],
      [374,906],[393,863],[413,807],[432,748],[446,677],[451,619],[456,543],[455,496],
      [449,452],[436,405]],
  },
  black: {
    hair: [[306,143],[394,125],[488,146],[557,190],[600,284],[625,378],[609,435],
      [581,443],[548,424],[507,419],[469,423],[463,370],[476,354],[487,345],[479,324],
      [461,309],[432,294],[416,290],[394,299],[372,312],[351,322],[335,310],[328,335],
      [338,372],[364,396],[391,405],[394,423],[371,421],[329,402],[288,406],[267,432],
      [261,467],[252,494],[265,522],[277,529],[264,566],[242,610],[216,659],[185,710],
      [167,739],[166,776],[169,795],[150,837],[154,897],[173,933],[141,957],[0,956],[0,330],
      [208,318],[238,280],[269,219],[287,190]],
    hoodie: [[278,403],[328,398],[388,414],[421,450],[505,453],[544,414],[580,421],
      [610,460],[618,520],[651,583],[681,558],[702,541],[721,504],[757,511],[794,519],
      [804,579],[787,640],[754,737],[712,784],[660,812],[672,862],[694,921],[699,989],
      [682,1049],[641,1055],[599,1034],[564,1000],[481,1005],[407,1042],[347,1021],
      [273,1026],[237,1052],[215,1026],[236,978],[218,955],[178,944],[152,918],
      [144,881],[156,849],[158,811],[173,795],[158,747],[182,704],[219,659],
      [249,611],[270,552],[259,520],[246,485],[259,439]],
    frontLocks: [
      [[369,190],[390,191],[400,218],[398,240],[390,261],[385,279],[381,297],
        [375,312],[371,322],[360,322],[348,316],[338,310],[334,297],[329,274],
        [335,244],[345,220],[354,202]],
      [[387,184],[419,187],[447,205],[473,231],[489,255],[503,282],[508,300],
        [499,310],[487,307],[476,319],[475,336],[464,353],[455,366],[448,375],
        [444,370],[450,359],[443,366],[438,363],[445,349],[450,332],
        [448,318],[442,307],[431,298],[422,287],[412,280],[400,270],[390,257],
        [382,237],[378,216]],
    ],
    shirt: [[389,416],[424,438],[467,455],[496,448],[521,440],[543,466],[566,501],
      [570,548],[571,609],[575,668],[584,751],[596,827],[606,892],[621,971],[633,1025],
      [668,1045],[663,1073],[659,1093],[563,1093],[503,1101],[420,1095],[366,1083],
      [285,1077],[227,1080],[236,1042],[256,1031],[277,1023],[329,1019],[381,1032],
      [406,1043],[422,1007],[438,953],[451,894],[459,829],[463,769],[458,707],[451,640],
      [443,581],[430,520],[417,485],[405,450]],
  },
};

const WIND_VERTEX = `#version 300 es
out vec2 uv;
void main() {
  vec2 corner = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  uv = vec2(corner.x, 1.0 - corner.y);
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

const WIND_FRAGMENT = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform sampler2D portrait;
uniform sampler2D motionLayers;
uniform float seconds;
uniform float visibleFraction;
uniform bool whitePortrait;
uniform vec2 artSize;
uniform float weaponGlow;
uniform float weaponBurst;
uniform float windGain;

float area(vec2 p, vec2 start, vec2 end, vec2 feather) {
  vec2 lower = smoothstep(start - feather, start + feather, p);
  vec2 upper = 1.0 - smoothstep(end - feather, end + feather, p);
  return lower.x * lower.y * upper.x * upper.y;
}

float distanceToWeapon(vec2 p, vec2 start, vec2 end) {
  vec2 ratio = vec2(artSize.x / artSize.y, 1.0);
  vec2 d = (end - start) * ratio;
  vec2 delta = (p - start) * ratio;
  return length(delta - clamp(dot(delta, d) / dot(d, d), 0.0, 1.0) * d);
}

vec4 lightPortrait(vec4 photo, vec2 p) {
  if (weaponGlow < 0.005 || photo.a < 0.003) return photo;
  vec3 raw = photo.rgb / photo.a;
  vec3 tint = whitePortrait ? vec3(0.40, 0.79, 1.0) : vec3(1.0, 0.62, 0.27);
  float contribution;
  float emission;
  if (whitePortrait) {
    if (p.y < .217 || p.y > .552) return photo;
    float blade = distanceToWeapon(p, vec2(.056, .447), vec2(.679, .329));
    float hilt = distanceToWeapon(p, vec2(.643, .340), vec2(.947, .280));
    float guard = distanceToWeapon(p, vec2(.697, .324), vec2(.729, .315));
    float bladeWidth = mix(.0022, .013, smoothstep(.058, .63, p.x));
    float coolMetal = smoothstep(.016, .113, raw.b - raw.r);
    float warmSkin = smoothstep(.065, .24, raw.r - raw.b);
    float bladeCore = (1.0 - smoothstep(bladeWidth * .55, bladeWidth, blade)) * coolMetal;
    float handleBody = (1.0 - smoothstep(.007, .019, hilt)) * (1.0 - warmSkin * .76);
    emission = .68 * bladeCore + .21 * handleBody + .18 * (1.0 - smoothstep(.004, .022, guard));
    contribution = .25 * (1.0 - smoothstep(.005, .061, min(blade, hilt))) +
      .10 * (1.0 - smoothstep(.008, .077, guard));
  } else {
    if (p.x < .105) return photo;
    float crescent = 1.0;
    if (p.y < .185) {
      crescent = min(distanceToWeapon(p, vec2(.155, .115), vec2(.285, .073)),
        distanceToWeapon(p, vec2(.285, .073), vec2(.474, .041)));
      crescent = min(crescent, distanceToWeapon(p, vec2(.474, .041), vec2(.650, .032)));
      crescent = min(crescent, distanceToWeapon(p, vec2(.650, .032), vec2(.778, .046)));
      crescent = min(crescent, distanceToWeapon(p, vec2(.778, .046), vec2(.907, .092)));
    }
    float pole = min(distanceToWeapon(p, vec2(.907, .092), vec2(.845, .163)),
      distanceToWeapon(p, vec2(.845, .163), vec2(.855, .986)));
    float amberMetal = smoothstep(.085, .35, raw.r - raw.b);
    float warmSkin = smoothstep(.16, .39, raw.r - raw.b);
    float head = 1.0 - smoothstep(.006, .028, crescent);
    float shaft = (1.0 - smoothstep(.005, .012, pole)) *
      (1.0 - warmSkin * area(p, vec2(.798, .252), vec2(.902, .317), vec2(.024, .018)) * .8);
    emission = head * (.22 + .33 * amberMetal) + shaft * (.22 + .23 * amberMetal);
    contribution = .22 * (1.0 - smoothstep(.007, .070, min(pole, crescent)));
  }
  float flareDistance = whitePortrait
    ? distanceToWeapon(p, vec2(.557, .351), vec2(.674, .329))
    : distanceToWeapon(p, vec2(.710, .036), vec2(.813, .061));
  float flashSpill = weaponBurst * .59 * (1.0 - smoothstep(.009, .083, flareDistance));
  vec3 lamp = tint * clamp(weaponGlow * (emission + contribution) + flashSpill, 0.0, .82);
  photo.rgb = (raw + (1.0 - raw) * lamp) * photo.a;
  return photo;
}

vec4 sampleFace(vec2 p) {
  return texture(portrait, clamp(p, vec2(0.0), vec2(1.0)));
}

float blinkAt(float phase, float start) {
  float elapsed = phase - start;
  return smoothstep(0.0, 0.086, elapsed) * (1.0 - smoothstep(0.122, 0.252, elapsed));
}

vec2 eyeToImage(vec2 point, vec2 axis) {
  return vec2(point.x * axis.x - point.y * axis.y, point.x * axis.y + point.y * axis.x);
}

// Eye contours and lid color are measured in the original PNG's pixels.
vec4 blinkEye(vec4 base, vec2 pixel, vec2 center, float angle, vec3 lens, vec2 skinPoint, float amount) {
  vec2 axis = vec2(cos(angle), sin(angle));
  vec2 delta = pixel - center;
  vec2 local = vec2(dot(delta, axis), dot(delta, vec2(-axis.y, axis.x)));
  float across = local.x / lens.x;
  if (abs(across) >= 1.0 || local.y < -lens.y - 2.0 || local.y > lens.z + 2.0) return base;
  float arch = pow(max(0.0, 1.0 - across * across), 0.64);
  float top = -lens.y * arch;
  float bottom = lens.z * arch;
  float mask = smoothstep(0.0, 0.12, 1.0 - abs(across))
    * smoothstep(-1.5, 0.8, local.y - top) * smoothstep(-1.5, 0.8, bottom - local.y);
  if (mask <= 0.0) return base;

  float seam = bottom * 0.82;
  float upper = mix(top, seam, amount);
  float lower = mix(bottom, seam, amount);
  vec4 paint = sampleFace(skinPoint / artSize);
  vec2 crease = center + eyeToImage(vec2(local.x, top - 2.7), axis);
  vec4 nearby = sampleFace(crease / artSize);
  float warmSkin = smoothstep(0.055, 0.22, nearby.r - nearby.b) * smoothstep(0.34, 0.62, nearby.r);
  paint.rgb = mix(paint.rgb, nearby.rgb, warmSkin * 0.46);
  vec2 below = center + eyeToImage(vec2(local.x, bottom + 4.1), axis);
  vec4 cheek = sampleFace(below / artSize);
  float cheekTone = smoothstep(0.035, 0.19, cheek.r - cheek.b) * smoothstep(0.28, 0.63, cheek.r);
  paint.rgb = mix(paint.rgb, cheek.rgb, cheekTone * 0.29);
  float lidShade = smoothstep(top - 1.5, bottom + 1.5, local.y);
  paint.rgb *= (0.936 + 0.073 * lidShade) * (1.0 - 0.055 * smoothstep(upper - 4.0, upper, local.y));
  if (local.y >= upper && local.y <= lower && lower - upper > 0.75) {
    float sampleY = mix(top, bottom, (local.y - upper) / (lower - upper));
    paint = sampleFace((center + eyeToImage(vec2(local.x, sampleY), axis)) / artSize);
  }
  float lash = (1.0 - smoothstep(0.52, 1.63, abs(local.y - upper))) * arch;
  paint.rgb = mix(paint.rgb, vec3(0.13, 0.093, 0.089), lash * smoothstep(0.43, 0.94, amount));
  paint.a = base.a;
  return mix(base, paint, mask * smoothstep(0.0, 0.23, amount));
}

vec4 blinkPortrait(vec4 base, vec2 point) {
  vec2 pixel = point * artSize;
  float phase = mod(seconds, whitePortrait ? 9.4 : 10.7);
  if (whitePortrait) {
    if (pixel.y < 204.0 || pixel.y > 247.0) return base;
    float amount = max(blinkAt(phase, 0.96), blinkAt(phase, 5.63));
    if (amount < 0.004) return base;
    base = blinkEye(base, pixel, vec2(452.5, 226.0), -0.08, vec3(25.0, 12.3, 14.0), vec2(451.0, 246.0), amount);
    return blinkEye(base, pixel, vec2(526.8, 225.0), -0.23, vec3(17.5, 11.9, 13.0), vec2(523.0, 244.0), amount);
  }
  if (pixel.y < 298.0 || pixel.y > 352.0) return base;
  float amount = max(blinkAt(phase, 2.22), blinkAt(phase, 6.89));
  if (amount < 0.004) return base;
  vec4 farEye = blinkEye(base, pixel, vec2(348.6, 330.5), .35, vec3(14.8, 11.3, 12.5), vec2(349.0, 350.0), amount);
  float freeOfFringe = smoothstep(334.5, 341.0, pixel.x + (pixel.y - 330.0) * .24) *
    smoothstep(312.0, 319.0, pixel.y);
  base = mix(base, farEye, freeOfFringe);
  return blinkEye(base, pixel, vec2(407.6, 320.6), -.21, vec3(23.6, 12.7, 14.2), vec2(407.0, 341.0), amount);
}

float browStroke(vec2 pixel, vec2 start, vec2 end) {
  vec2 line = end - start;
  vec2 delta = pixel - start;
  float t = clamp(dot(delta, line) / dot(line, line), 0.0, 1.0);
  return 1.0 - smoothstep(3.5, 8.0, length(delta - t * line));
}

float browAnchor(vec2 pixel) {
  // Each asymmetric brow stays on the face, leaving the pieces of hair in between free.
  if (whitePortrait) {
    if (pixel.y < 190.0 || pixel.y > 220.0) return 0.0;
    return max(browStroke(pixel, vec2(433.0, 201.0), vec2(475.0, 212.0)),
               browStroke(pixel, vec2(513.0, 208.0), vec2(540.0, 196.0)));
  }
  if (pixel.y < 281.0 || pixel.y > 326.0) return 0.0;
  return max(browStroke(pixel, vec2(332.0, 309.0), vec2(351.0, 316.0)),
             browStroke(pixel, vec2(379.0, 314.0), vec2(423.0, 294.0)));
}

float darkFrontHair(vec4 sampleColor) {
  vec3 rgb = sampleColor.rgb / max(sampleColor.a, .01);
  return (1.0 - smoothstep(.067, .146, rgb.r - rgb.b)) *
    (1.0 - smoothstep(.36, .57, max(rgb.r, max(rgb.g, rgb.b))));
}

void main() {
  vec2 point = vec2(uv.x, uv.y * visibleFraction);
  // Below the clothes, only the black staff's narrow band still receives light.
  // Every painted motion mask (including its feather) ends above these cutoffs.
  if (whitePortrait ? point.y > .57 : point.y > .65) {
    vec4 still = texture(portrait, point);
    color = whitePortrait || point.x < .70 ? still : lightPortrait(still, point);
    return;
  }
  if (windGain <= .004) {
    color = lightPortrait(texture(portrait, point), point);
    return;
  }
  float t = seconds + (whitePortrait ? 0.0 : 1.14);
  vec3 mask = texture(motionLayers, point).rgb;
  float hair = mask.r;
  bool frontRegion = !whitePortrait && point.y < .229;
  float frontLocks = frontRegion ? mask.b : 0.0;
  float shirt = frontRegion ? 0.0 : mask.b * (1.0 - hair);
  float hoodie = mask.g * (1.0 - max(hair, shirt));
  vec2 drift = vec2(0.0);
  float skullSilhouette = 0.0;

  if (hair > .004) {
    vec2 root = whitePortrait ? vec2(.530, .056) : vec2(.456, .104);
    float loose = smoothstep(.06, .46, length((point - root) * vec2(1.0, 1.6)));
    vec2 head = whitePortrait ? vec2(459.0, 174.0) : vec2(422.0, 269.0);
    vec2 headRadius = whitePortrait ? vec2(108.0, 122.0) : vec2(110.0, 120.0);
    float scalp = 1.0 - smoothstep(.91, 1.34, length((point * artSize - head) / headRadius));
    float fringeTip = whitePortrait
      ? area(point, vec2(.444, .080), vec2(.618, .125), vec2(.016, .006)) * smoothstep(.088, .118, point.y)
      : area(point, vec2(.347, .127), vec2(.549, .184), vec2(.016, .006)) * smoothstep(.137, .179, point.y);
    vec2 freeAmplitude = mix(vec2(.0048, .0019), vec2(.019, .0057), loose);
    vec2 rootedAmplitude = mix(vec2(.00052, .00029), vec2(.0042, .0018), fringeTip);
    vec2 amplitude = mix(freeAmplitude, rootedAmplitude, scalp);
    skullSilhouette = scalp;
    float gust = .73 * sin(t * 1.48 - point.y * 18.0 + point.x * 3.2) +
      .27 * sin(t * 2.75 - point.y * 29.0 + point.x * 6.0);
    float lift = sin(t * 1.62 - point.y * 21.0 + point.x * 5.5);
    float face = whitePortrait
      ? area(point, vec2(.48, .125), vec2(.611, .179), vec2(.010, .008))
      : area(point, vec2(.380, .181), vec2(.533, .230), vec2(.010, .008));
    drift += hair * (1.0 - face) * amplitude * vec2(gust, lift);
  }

  if (frontLocks > .004) {
    // The fringe ends before the cheek lock, so each bends over its own length.
    float temple = smoothstep(.438, .511, point.x);
    float tip = smoothstep(.116, mix(.182, .207, temple), point.y);
    float sweep = sin(t * 1.82 - point.y * 18.0 + point.x * 7.3);
    float lift = sin(t * 1.71 - point.y * 15.0 + point.x * 3.8 + .65);
    vec2 looseLock = tip * vec2(.0063 * sweep, .0031 * lift);
    drift = mix(drift, looseLock, frontLocks);
  }

  if (hoodie + shirt > .004) {
    float hem = whitePortrait ? .545 : .602;
    float shoulder = whitePortrait ? .218 : .272;
    float loose = smoothstep(shoulder, hem, point.y);
    float coatPhase = t * 1.43 + (point.x - .5) * 4.0 - point.y * 8.0;
    float shirtPhase = t * 1.24 + (point.x - .5) * 3.0 - point.y * 8.0 - 2.32;
    vec2 outerCloth = vec2(mix(.0025, .0115, loose) * sin(coatPhase),
      mix(.0011, .0056, loose) * cos(coatPhase + .36));
    vec2 innerCloth = vec2(mix(.0018, .0064, loose) * sin(shirtPhase),
      mix(.0009, .0044, loose) * cos(shirtPhase + .52));
    float wrists = whitePortrait
      ? max(area(point, vec2(.247, .339), vec2(.452, .411), vec2(.036, .018)),
            area(point, vec2(.757, .244), vec2(.983, .341), vec2(.045, .024)))
      : max(area(point, vec2(.193, .523), vec2(.300, .585), vec2(.027, .019)),
            area(point, vec2(.788, .249), vec2(.920, .348), vec2(.040, .024)));
    drift += (hoodie * outerCloth + shirt * innerCloth) * (1.0 - wrists);
  }

  // The sword and scythe are registered to a separate light canvas.
  if (whitePortrait) {
    float bladeDistance = abs(point.y - (.4575 - .188 * point.x));
    drift *= smoothstep(.025, .048, bladeDistance);
  } else {
    float shaftLock = smoothstep(.790, .822, point.x) * (1.0 - smoothstep(.877, .909, point.x));
    drift *= 1.0 - shaftLock;
  }

  float brow = browAnchor(point * artSize);
  vec2 samplePoint = point - drift * windGain * (1.0 - brow);
  if (any(lessThan(samplePoint, vec2(0.0))) || any(greaterThan(samplePoint, vec2(1.0)))) {
    color = vec4(0.0);
  } else {
    vec4 moved = texture(portrait, samplePoint);
    // A flattened portrait has no skin underneath the fringe. At the contact
    // edge, allow hair-to-hair sampling and leave the face and silhouette fixed.
    if (!whitePortrait && point.y > .147 && point.y < .232 && point.x > .351 && point.x < .579) {
      vec4 rest = texture(portrait, point);
      float maskSource = samplePoint.y < .229 ? texture(motionLayers, samplePoint).b : 0.0;
      float hairOnly = min(darkFrontHair(rest), darkFrontHair(moved));
      float skinContact = area(point, vec2(.366, .152), vec2(.568, .223), vec2(.015, .008));
      float keepMotion = smoothstep(.08, .64, min(frontLocks, maskSource)) * hairOnly;
      moved = mix(moved, rest, skinContact * (1.0 - keepMotion));
    }
    if (skullSilhouette > .004) {
      // Keep the head outline fixed while the strands can shift over it.
      vec4 rest = texture(portrait, point);
      vec3 strand = moved.rgb / max(.001, moved.a);
      vec3 rootedColor = mix(rest.rgb, strand * rest.a, smoothstep(.64, .985, moved.a));
      moved = mix(moved, vec4(rootedColor, rest.a), skullSilhouette);
    }
    vec4 blinked = windGain > .004 ? mix(moved, blinkPortrait(moved, point), windGain) : moved;
    if (brow > .004) blinked = mix(blinked, texture(portrait, point), brow);
    color = lightPortrait(blinked, point);
  }
}`;

function paintMotionLayers(photo, spec) {
  const mask = document.createElement("canvas");
  mask.width = Math.ceil(photo.naturalWidth / 2);
  mask.height = Math.ceil(photo.naturalHeight / 2);
  const paint = mask.getContext("2d");
  paint.fillStyle = "black";
  paint.fillRect(0, 0, mask.width, mask.height);
  paint.setTransform(mask.width / photo.naturalWidth, 0, 0, mask.height / photo.naturalHeight, 0, 0);
  paint.globalCompositeOperation = "lighter";
  paint.filter = "blur(2px)";
  const shapes = MOTION_LAYERS[spec.name];
  function fillRegion(points) {
    const [first, ...rest] = points;
    paint.beginPath();
    paint.moveTo(...first);
    for (const point of rest) paint.lineTo(...point);
    paint.closePath();
    paint.fill();
  }
  for (const [part, channel] of [["hair", "red"], ["hoodie", "lime"], ["shirt", "blue"]]) {
    paint.fillStyle = channel;
    fillRegion(shapes[part]);
  }
  if (shapes.frontLocks) {
    paint.fillStyle = "blue";
    paint.filter = "blur(1px)";
    for (const lock of shapes.frontLocks) fillRegion(lock);
  }
  return mask;
}

function createWindRenderer(layer, photo, spec) {
  const gl = layer.getContext("webgl2", { alpha: true, antialias: false, depth: false, powerPreference: "low-power" });
  if (!gl) return null;
  const program = gl.createProgram();
  const shaders = [];
  let texture;
  let motionTexture;
  try {
    for (const [type, source] of [[gl.VERTEX_SHADER, WIND_VERTEX], [gl.FRAGMENT_SHADER, WIND_FRAGMENT]]) {
      const shader = gl.createShader(type);
      shaders.push(shader);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, photo);
    gl.uniform1i(gl.getUniformLocation(program, "portrait"), 0);

    motionTexture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, motionTexture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, paintMotionLayers(photo, spec));
    gl.uniform1i(gl.getUniformLocation(program, "motionLayers"), 1);
    gl.activeTexture(gl.TEXTURE0);
    if (gl.getError() !== gl.NO_ERROR) throw Error("Portrait textures failed to load.");
    gl.uniform1i(gl.getUniformLocation(program, "whitePortrait"), spec.name === "white" ? 1 : 0);
    gl.uniform2f(gl.getUniformLocation(program, "artSize"), photo.naturalWidth, photo.naturalHeight);
  } catch (error) {
    gl.deleteTexture(texture);
    gl.deleteTexture(motionTexture);
    gl.deleteProgram(program);
    throw error;
  } finally {
    for (const shader of shaders) gl.deleteShader(shader);
  }
  const time = gl.getUniformLocation(program, "seconds");
  const visible = gl.getUniformLocation(program, "visibleFraction");
  const lightLevel = gl.getUniformLocation(program, "weaponGlow");
  const burstLevel = gl.getUniformLocation(program, "weaponBurst");
  const gain = gl.getUniformLocation(program, "windGain");
  let viewportWidth = 0;
  let viewportHeight = 0;
  let lastFraction;

  return {
    draw(seconds, fraction, glow = 0, burst = 0, motion = 1) {
      if (layer.width !== viewportWidth || layer.height !== viewportHeight) {
        viewportWidth = layer.width;
        viewportHeight = layer.height;
        gl.viewport(0, 0, viewportWidth, viewportHeight);
      }
      if (fraction !== lastFraction) {
        lastFraction = fraction;
        gl.uniform1f(visible, fraction);
      }
      gl.uniform1f(time, seconds);
      gl.uniform1f(lightLevel, glow);
      gl.uniform1f(burstLevel, burst);
      gl.uniform1f(gain, motion);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      gl.deleteTexture(texture);
      gl.deleteTexture(motionTexture);
      gl.deleteProgram(program);
    },
  };
}

function weaponEnergy(state, elapsed, flashAge) {
  let strength = state.working ? .44 + .045 * Math.sin(elapsed / 570) : IDLE_GLOW + .12 * (1 + Math.sin(elapsed / 530)) / 2;
  if (state.question) {
    const phase = (elapsed % QUESTION_PERIOD) / 980;
    const pulse = phase < 1 ? Math.sin(Math.PI * phase) ** 2 : 0;
    strength = Math.max(strength, IDLE_GLOW + .61 * pulse);
  }
  if (flashAge >= 0 && flashAge < FLASH_LENGTH) {
    const attack = Math.min(1, flashAge / 82);
    const decay = (1 - flashAge / FLASH_LENGTH) ** 1.65;
    strength = Math.max(strength, attack * decay);
  }
  return strength;
}

function flashEnvelope(age, peak, hold, fade) {
  return Math.min(1, age / peak) * Math.max(0, 1 - (Math.max(0, age - hold) / fade)) ** 1.45;
}

function weaponFlow(mode, elapsed, flashAge) {
  if (mode === "completion") {
    const phase = Math.max(0, Math.min(1, (flashAge - 65) / 855));
    return { phase, power: .25 + .53 * Math.sin(Math.PI * Math.min(1, flashAge / FLASH_LENGTH)),
      burst: flashEnvelope(flashAge, 72, 275, 663), age: flashAge };
  }
  if (mode === "question") {
    const age = elapsed % QUESTION_PERIOD;
    const phase = age / 980;
    if (phase < 1) return { phase: Math.max(0, (phase - .11) / .89), power: .68 * Math.sin(Math.PI * phase),
      burst: .77 * flashEnvelope(age, 97, 217, 530), age };
  }
  const phase = (elapsed % 2720) / 2720;
  return { phase, power: (mode === "working" ? .69 : .56) * (.32 + .68 * Math.sin(Math.PI * phase)) };
}

function paintFlow(context, spec, width, height, flow, seconds, blade) {
  const start = spec.edge[0];
  const end = spec.edge.at(-1);
  const head = 1 - flow.phase;
  const gradient = context.createLinearGradient(start[0] * width, start[1] * height, end[0] * width, end[1] * height);
  const stop = (offset, color) => gradient.addColorStop(Math.max(0, Math.min(1, offset)), color);
  stop(head - .104, `rgba(${spec.color},0)`);
  stop(head - .022, `rgba(${spec.color},${flow.power * .64})`);
  stop(head, `rgba(255,252,231,${flow.power + .20})`);
  stop(head + .104, `rgba(${spec.color},${flow.power * .68})`);
  stop(head + .33, `rgba(${spec.color},0)`);
  context.shadowBlur = 14 + 17 * flow.power;
  context.shadowColor = `rgba(${spec.color},${.56 + flow.power * .38})`;
  context.strokeStyle = gradient;
  context.lineWidth = 16 + flow.power * 10;
  context.globalAlpha = .43;
  context.stroke(blade);
  context.globalAlpha = 1;
  context.lineWidth = 8.3 + flow.power * 6.7;
  context.stroke(blade);
  context.shadowBlur = 0;

  // Keep the fine highlight on the inlay, or let it ripple past the gap behind the sword fingers.
  context.beginPath();
  let previous = null;
  let connected = false;
  for (const point of spec.edge) {
    if (!point) {
      previous = null;
      connected = false;
      continue;
    }
    if (previous) {
      for (let i = 0; i <= 8; i += 1) {
        const q = i / 8;
        const px = previous[0] + (point[0] - previous[0]) * q;
        const py = previous[1] + (point[1] - previous[1]) * q;
        const p = (px - start[0]) / (end[0] - start[0]);
        const fade = Math.max(0, 1 - Math.abs(p - head - .055) / .22);
        if (!fade) {
          connected = false;
          continue;
        }
        const ripple = Math.sin(p * 52 - seconds * 9) * (3.2 + 4.2 * flow.power) * fade * (spec.flowRipple ?? 1);
        if (connected) context.lineTo(px * width, py * height + ripple);
        else context.moveTo(px * width, py * height + ripple);
        connected = true;
      }
    }
    previous = point;
  }
  context.lineWidth = 1.45;
  context.strokeStyle = gradient;
  context.stroke();
}

function paintWeaponBurst(context, spec, width, height, mode, flow) {
  const power = flow?.burst ?? 0;
  if (power < .025) return;
  const completed = mode === "completion";
  const [bx, by] = spec.edge.at(-1);
  const x = bx * width;
  const y = by * height;
  const start = spec.edge[0];
  const angle = Math.atan2(start[1] * height - y, start[0] * width - x);
  const radius = Math.min(completed ? 151 : 123, width * (completed ? .219 : .193)) * (.65 + .35 * power);

  context.save();
  context.translate(x, y);
  context.rotate(angle);
  context.globalCompositeOperation = "lighter";

  // Broad colored bloom, then a short hot core centered on the weapon.
  const bloom = context.createRadialGradient(0, 0, 0, 0, 0, radius);
  bloom.addColorStop(0, `rgba(255,255,247,${.95 * power})`);
  bloom.addColorStop(.14, `rgba(255,253,235,${.76 * power})`);
  bloom.addColorStop(.34, `rgba(${spec.color},${.52 * power})`);
  bloom.addColorStop(.69, `rgba(${spec.color},${.19 * power})`);
  bloom.addColorStop(1, `rgba(${spec.color},0)`);
  context.fillStyle = bloom;
  context.fillRect(-radius, -radius, radius * 2, radius * 2);

  const streak = context.createLinearGradient(-radius * .72, 0, radius * 1.76, 0);
  streak.addColorStop(0, `rgba(${spec.color},0)`);
  streak.addColorStop(.20, `rgba(${spec.color},${.49 * power})`);
  streak.addColorStop(.29, `rgba(255,255,246,${.96 * power})`);
  streak.addColorStop(.55, `rgba(255,252,232,${.70 * power})`);
  streak.addColorStop(.84, `rgba(${spec.color},${.22 * power})`);
  streak.addColorStop(1, `rgba(${spec.color},0)`);
  context.beginPath();
  context.moveTo(-radius * .72, 0);
  context.quadraticCurveTo(-radius * .09, -radius * .078, radius * 1.76, 0);
  context.quadraticCurveTo(radius * .34, radius * .066, -radius * .72, 0);
  context.fillStyle = streak;
  context.fill();

  const spread = Math.min(1, flow.age / 640);
  const sparkCount = completed ? 26 : 16;
  context.lineCap = "round";
  for (let i = 0; i < sparkCount; i += 1) {
    const a = i * 2.399 + .34;
    const reach = (.32 + ((i * 17) % 25) / 30) * radius * (.18 + spread * .92);
    const sx = Math.cos(a) * reach + spread * radius * .36;
    const sy = Math.sin(a) * reach * .75;
    const line = (2 + ((i * 7) % 10)) * (.9 + spread);
    context.strokeStyle = i % 3 ? `rgba(${spec.color},${power * (.34 + (i % 4) * .13)})`
      : `rgba(255,251,223,${.92 * power})`;
    context.lineWidth = i % 4 ? 1.35 : 2.25;
    context.beginPath();
    context.moveTo(sx - Math.cos(a) * line, sy - Math.sin(a) * line);
    context.lineTo(sx, sy);
    context.stroke();
  }
  context.restore();
}

function traceBlade(spec, width, height) {
  const blade = new Path2D();
  let connected = false;
  for (const point of spec.edge) {
    if (!point) {
      connected = false;
      continue;
    }
    const [x, y] = point;
    if (connected) blade.lineTo(x * width, y * height);
    else blade.moveTo(x * width, y * height);
    connected = true;
  }
  return blade;
}

function makeFlowMask(spec) {
  const mask = document.createElement("canvas");
  const width = 320;
  const artHeight = 640;
  const edge = spec.edge.filter(Boolean);
  const xs = edge.map(([x]) => x * width);
  const ys = edge.map(([, y]) => y * artHeight);
  // Crop the compositor surface to the blade and soft fringe in artwork coordinates.
  const margin = 24;
  const left = Math.max(0, Math.floor(Math.min(...xs) - margin));
  const top = Math.max(0, Math.floor(Math.min(...ys) - margin));
  const right = Math.min(width, Math.ceil(Math.max(...xs) + margin));
  const bottom = Math.min(artHeight, Math.ceil(Math.max(...ys) + margin));
  mask.width = right - left;
  mask.height = bottom - top;
  const ctx = mask.getContext("2d");
  ctx.translate(-left, -top);
  const blade = traceBlade(spec, width, artHeight);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = 9;
  ctx.shadowBlur = 10;
  ctx.shadowColor = "rgba(255,255,255,.28)";
  ctx.strokeStyle = "rgba(255,255,255,.23)";
  ctx.stroke(blade);
  ctx.shadowBlur = 0;
  ctx.lineWidth = spec.name === "white" ? 4.4 : 2.6;
  ctx.strokeStyle = "rgba(255,255,255,.84)";
  ctx.stroke(blade);
  return {
    maskImage: 'url("' + mask.toDataURL("image/png") + '")',
    left: (left * 100 / width) + "%",
    top: (top * 100 / artHeight) + "%",
    width: (mask.width * 100 / width) + "%",
    height: (mask.height * 100 / artHeight) + "%",
  };
}

function weaponGeometry(spec, width, height, ratio) {
  const blade = traceBlade(spec, width, height);
  const edge = spec.edge.filter(Boolean);
  const [ex, ey] = spec.emitter;
  const [bx, by] = edge.at(-1);
  const [[sx, sy]] = edge;
  const angle = Math.atan2((sy - by) * height, (sx - bx) * width);
  const radius = Math.min(151, width * .219);
  // Bound the round bloom, rotated hot streak and its sparks throughout the burst.
  const cos = Math.abs(Math.cos(angle));
  const sin = Math.abs(Math.sin(angle));
  const burstX = radius * Math.max(1.76 * cos + .08 * sin, 1.57 * cos + .94 * sin, 1) + 24;
  const burstY = radius * Math.max(1.76 * sin + .08 * cos, 1.57 * sin + .94 * cos, 1) + 24;
  const xs = edge.map(([x]) => x * width);
  const ys = edge.map(([, y]) => y * height);
  const blurMargin = 105;
  // Round outward at the device pixel grid so the glow stays registered to the artwork.
  const left = Math.max(0, Math.floor(Math.min(Math.min(...xs) - blurMargin, ex * width - 62, bx * width - burstX) * ratio));
  const top = Math.max(0, Math.floor(Math.min(Math.min(...ys) - blurMargin, ey * height - 62, by * height - burstY) * ratio));
  const right = Math.min(Math.ceil(width * ratio), Math.ceil(Math.max(Math.max(...xs) + blurMargin, ex * width + 62, bx * width + burstX) * ratio));
  const bottom = Math.min(Math.ceil(height * ratio), Math.ceil(Math.max(Math.max(...ys) + blurMargin, ey * height + 62, by * height + burstY) * ratio));
  return { blade, left, top, right, bottom };
}

function paintWeapon(view, strength, mode, seconds, flow) {
  const { context, figure, spec } = view;
  if (!context || !view.box) return;
  const { width, height, blade, left, top, right, bottom, ratio } = view.box;
  context.clearRect(left / ratio, top / ratio, (right - left) / ratio, (bottom - top) / ratio);
  const energy = strength.toFixed(2);
  if (figure.dataset.wfWeaponEnergy !== energy) figure.dataset.wfWeaponEnergy = energy;
  if (figure.dataset.wfWeaponMode !== mode) figure.dataset.wfWeaponMode = mode;
  if (strength < .005) return;

  const strong = mode === "completion" || mode === "question";
  context.lineJoin = "round";
  context.lineCap = "round";
  context.lineWidth = (strong ? 5.5 : 7) + 9 * strength;
  context.shadowBlur = 15 + 24 * strength;
  context.shadowColor = `rgba(${spec.color}, ${.36 + .57 * strength})`;
  context.strokeStyle = `rgba(${spec.color}, ${.06 + .32 * strength})`;
  context.stroke(blade);

  context.shadowBlur = 0;
  context.lineWidth = 1.6 + 2.6 * strength;
  context.strokeStyle = `rgba(${spec.color}, ${.12 + .76 * strength})`;
  context.stroke(blade);
  context.lineWidth = .85 + 1.05 * strength;
  context.strokeStyle = `rgba(251,252,248,${.16 + .71 * strength})`;
  context.stroke(blade);
  if (flow) paintFlow(context, spec, width, height, flow, seconds, blade);

  const [ex, ey] = spec.emitter;
  const x = ex * width;
  const y = ey * height;
  const size = mode === "completion" ? 7 + 43 * strength : 11 + 49 * strength;
  const glow = context.createRadialGradient(x, y, 0, x, y, size);
  glow.addColorStop(0, `rgba(255,250,240,${.92 * strength})`);
  glow.addColorStop(.28, `rgba(${spec.color}, ${.52 * strength})`);
  glow.addColorStop(1, `rgba(${spec.color}, 0)`);
  context.fillStyle = glow;
  context.fillRect(x - size, y - size, size * 2, size * 2);

  if (strength > .46 && strong) {
    context.strokeStyle = `rgba(${spec.color},${.46 * strength})`;
    context.lineWidth = mode === "completion" ? 2 : 1.2;
    context.beginPath();
    context.ellipse(x, y, size * .77, size * .49, -.25, 0, Math.PI * 2);
    context.stroke();

    context.fillStyle = `rgba(${spec.color},${.68 * strength})`;
    const count = mode === "completion" ? 7 : 3;
    for (let i = 0; i < count; i += 1) {
      const phase = (seconds * .9 + i * .31) % 1;
      const angle = i * 2.40;
      context.globalAlpha = 1 - phase;
      context.beginPath();
      context.arc(x + Math.cos(angle) * phase * size * 1.17,
        y + Math.sin(angle) * phase * size * .8, 1.45 - .65 * phase, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }
  paintWeaponBurst(context, spec, width, height, mode, flow);
}

module.exports = function shuangshaPortraits(ctx) {
  const root = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const reduceMotion = () => reduced.matches || root.getAttribute("data-reduced-motion") === "true";
  const views = PORTRAITS.map(spec => {
    const figure = document.createElement("div");
    figure.dataset.wfShuangsha = spec.name;
    figure.setAttribute("aria-hidden", "true");
    figure.hidden = true;
    const art = document.createElement("img");
    art.alt = "";
    art.draggable = false;
    const windLayer = document.createElement("canvas");
    windLayer.dataset.wfShuangshaLayer = "wind";
    windLayer.hidden = true;
    const canvas = document.createElement("canvas");
    canvas.dataset.wfShuangshaLayer = "weapon";
    const flow = document.createElement("div");
    flow.dataset.wfShuangshaLayer = "flow";
    flow.hidden = true;
    const band = document.createElement("div");
    flow.append(band);
    figure.append(art, windLayer, canvas, flow);
    document.body.append(figure);
    const view = { spec, figure, art, windLayer, wind: null, canvas, context: null,
      flow, band, flowMode: "", flowAnimation: null, box: null, glowDirty: true };
    ctx.on(windLayer, "webglcontextlost", () => {
      view.wind = null;
      art.hidden = false;
      windLayer.hidden = true;
    });
    return view;
  });

  ctx.style(`
    [data-wf-shuangsha] {
      position: fixed;
      z-index: -1;
      overflow: visible;
      pointer-events: none;
      user-select: none;
      transform-origin: 50% 72%;
    }
    [data-wf-shuangsha][data-wf-portrait-moving] { animation: wf-shuangsha-idle 3.9s ease-in-out infinite alternate; }
    [data-wf-shuangsha] > [data-wf-shuangsha-layer="flow"] {
      position:absolute; top:0; left:0; width:100%; overflow:hidden; pointer-events:none;
      mask-size:100% 100%; mask-repeat:no-repeat; mix-blend-mode:screen;
    }
    [data-wf-shuangsha-layer="flow"] > div {
      position:absolute; inset:0;
      background:linear-gradient(90deg, transparent 32%, rgba(var(--wf-blade-flow),.16) 38%,
        rgba(var(--wf-blade-flow),.60) 48%, rgba(255,253,239,.82) 52%,
        rgba(var(--wf-blade-flow),.40) 58%, transparent 69%);
    }
    [data-wf-shuangsha] > :is(img, canvas) { position:absolute; inset:0; width:100%; height:100%; display:block; }
    [data-wf-shuangsha] > [data-wf-shuangsha-layer="weapon"] { mix-blend-mode: screen; }
    [data-wf-shuangsha] > [hidden] { display: none; }
    [data-wf-shuangsha][hidden] { display:none; }
    @keyframes wf-shuangsha-idle {
      from { transform: translateY(1.5px); }
      to { transform: translateY(-5.5px); }
    }
    html[data-reduced-motion="true"] [data-wf-shuangsha] { animation: none; }
    @media (prefers-reduced-motion: reduce) { [data-wf-shuangsha] { animation: none; } }
    @media (min-width: 2300px) {
      html[data-wf-shuangsha-ready][data-woodfish-codex] [data-app-shell-frame][data-app-shell-sidebar-open="true"][data-app-shell-responsive-sidebar="false"]
        [data-app-action-timeline-scroll] [class~="max-w-(--thread-body-max-width)"] { inset-inline-start: 0 !important; }
    }
  `);

  let disposed = false;
  let assetsReady = false;
  let timeline;
  let composer;
  let layoutFrame = 0;
  let paintFrame = 0;
  let paintTimer = 0;
  let immediatePaint = false;
  let lastPaint = -Infinity;
  let lastWindPaint = -Infinity;
  let windSeconds = 0;
  let wasImpact = false;
  let since = performance.now();
  let flashAt = -Infinity;
  let pendingFlashes = 0;
  let state = { working: false, question: false };

  function setPortraitLayout(view, page, input, height) {
    const width = height * view.art.naturalWidth / view.art.naturalHeight;
    const ratio = Math.min(devicePixelRatio || 1, 1.25);
    const top = Math.max(page.top + 3, page.bottom - height * .76) + (PORTRAITS[1].crown - view.spec.crown) * height;
    const visibleHeight = Math.min(height, Math.ceil(innerHeight - top + 12));
    const artRatio = Math.min(devicePixelRatio || 1, 1);
    const pixelWidth = Math.ceil(width * artRatio);
    const pixelHeight = Math.ceil(visibleHeight * artRatio);

    if (!view.context) {
      view.context = view.canvas.getContext("2d");
      Object.assign(view.flow.style, makeFlowMask(view.spec));
      view.flow.style.setProperty("--wf-blade-flow", view.spec.color);
    }
    if (!view.windInitialized) {
      view.windInitialized = true;
      try {
        view.wind = createWindRenderer(view.windLayer, view.art, view.spec);
      } catch (error) {
        ctx.log("双煞风动加载失败: " + error.message);
      }
    }

    const visibleFraction = visibleHeight / height;
    const current = view.box;
    if (current?.width !== width || current?.height !== height || current?.ratio !== ratio ||
        current?.visibleFraction !== visibleFraction || current?.artRatio !== artRatio) {
      const geometry = weaponGeometry(view.spec, width, height, ratio);
      const { left, top: glowTop, right, bottom } = geometry;
      const canvasWidth = right - left;
      const canvasHeight = bottom - glowTop;
      if (view.canvas.width !== canvasWidth) view.canvas.width = canvasWidth;
      if (view.canvas.height !== canvasHeight) view.canvas.height = canvasHeight;
      Object.assign(view.canvas.style, {
        inset: "auto", left: (left / ratio) + "px", top: (glowTop / ratio) + "px",
        width: (canvasWidth / ratio) + "px", height: (canvasHeight / ratio) + "px",
      });
      view.context?.setTransform(ratio, 0, 0, ratio, -left, -glowTop);
      view.box = { width, height, ratio, artRatio, visibleFraction, ...geometry };
      view.glowDirty = true;

      if (view.wind) {
        if (view.windLayer.width !== pixelWidth) view.windLayer.width = pixelWidth;
        if (view.windLayer.height !== pixelHeight) view.windLayer.height = pixelHeight;
        view.windLayer.style.height = visibleHeight + "px";
        view.wind.draw(windSeconds, visibleFraction, view.lastWeaponGlow ?? IDLE_GLOW, 0, reduceMotion() ? 0 : 1);
        view.art.hidden = true;
        view.windLayer.hidden = false;
      }
    }
    const white = view.spec.name === "white";
    const left = white ? page.left + 9 - width * .037 : Math.min(page.right, innerWidth - 8) - width * .935;
    // The inner side fades behind chat instead of ending in a visible vertical clip.
    const maskImage = white
      ? `linear-gradient(to right, transparent ${page.left - left - 3}px, #000 ${page.left - left + 11}px, #000 ${Math.max(width * .66, input.left - left + 54)}px, transparent 98%)`
      : `linear-gradient(to right, transparent ${Math.max(width * .17, input.right - left - width * .23)}px, #000 ${Math.max(width * .39, input.right - left - 14)}px, #000 98%, transparent)`;

    Object.assign(view.figure.style, {
      left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px`, maskImage,
    });
    view.figure.hidden = false;
  }

  function layout() {
    layoutFrame = 0;
    if (disposed || !assetsReady) return;
    const nextTimeline = [...document.querySelectorAll(TIMELINE)].find(node => node.getBoundingClientRect().width > 0);
    const nextComposer = nextTimeline?.querySelector(COMPOSER);
    if (nextTimeline !== timeline || nextComposer !== composer) {
      resize.disconnect();
      timeline = nextTimeline;
      composer = nextComposer;
      if (timeline) resize.observe(timeline);
      if (composer) resize.observe(composer);
    }
    const page = timeline?.getBoundingClientRect();
    const input = composer?.getBoundingClientRect();
    const gaps = page && input ? [input.left - page.left - 22, Math.min(innerWidth - 8, page.right) - input.right - 11] : [];
    const height = gaps.length ? Math.min((page.height - 5) / .76, 1690, ...gaps.map((gap, i) =>
      2 * gap * views[i].art.naturalHeight / views[i].art.naturalWidth)) : 0;
    for (const view of views) {
      if (height < 165) {
        view.figure.hidden = true;
        setPresentation(view, false, "");
        view.box = null;
        continue;
      }
      setPortraitLayout(view, page, input, height);
    }
    startPaint(views.some(view => view.box && view.glowDirty));
  }

  function queueLayout() {
    if (!layoutFrame && !disposed) layoutFrame = requestAnimationFrame(layout);
  }

  function setPresentation(view, moving, flowMode) {
    if (view.figure.hasAttribute("data-wf-portrait-moving") !== moving)
      view.figure.toggleAttribute("data-wf-portrait-moving", moving);
    if (view.flowMode === flowMode) return;
    view.flowAnimation?.cancel();
    view.flowAnimation = null;
    view.flowMode = flowMode;
    view.flow.hidden = !flowMode;
    if (!flowMode) return;
    // The mask and glow stay fixed. Only the light band is composited across them.
    view.flowAnimation = view.band.animate(
      [{ transform: "translateX(68%)" }, { transform: "translateX(-70%)" }],
      { duration: flowMode === "working" ? 2720 : 2240,
        iterations: Infinity,
        delay: flowMode === "working" && view.spec.name === "black" ? -330 : 0,
        easing: "linear", fill: "both" }
    );
  }

  function stopPaint() {
    if (paintFrame) cancelAnimationFrame(paintFrame);
    clearTimeout(paintTimer);
    paintFrame = paintTimer = 0;
  }

  function startPaint(force = false, nextAt = performance.now()) {
    if (disposed || !assetsReady) return;
    // A visible window still shows status cues when another app owns the keyboard.
    const visible = !document.hidden && views.some(view => view.box);
    if (!visible || reduceMotion()) {
      stopPaint();
      for (const view of views) setPresentation(view, false, "");
      wasImpact = false;
      lastWindPaint = -Infinity;
      if (!visible) return;
      const mode = state.question ? "question" : state.working ? "working" : "idle";
      const strength = mode === "working" ? .40 : IDLE_GLOW;
      for (const view of views) {
        if (!view.box) continue;
        view.lastWeaponGlow = strength;
        view.wind?.draw(0, view.box.visibleFraction, strength, 0, 0);
        paintWeapon(view, strength, mode, performance.now() / 1000);
        view.glowDirty = false;
      }
      return;
    }
    if (force) {
      immediatePaint = true;
      clearTimeout(paintTimer);
      paintTimer = 0;
    }
    if (paintFrame || paintTimer) return;
    const delay = nextAt - performance.now() - 3;
    if (delay > 3 && !immediatePaint) {
      paintTimer = setTimeout(() => {
        paintTimer = 0;
        paintFrame = requestAnimationFrame(tick);
      }, delay);
    } else {
      paintFrame = requestAnimationFrame(tick);
    }
  }

  function tick(now) {
    paintFrame = 0;
    if (document.hidden || reduceMotion() || !views.some(view => view.box)) {
      startPaint();
      return;
    }
    if (pendingFlashes && now - flashAt >= FLASH_LENGTH) {
      flashAt = now;
      pendingFlashes -= 1;
    }
    const flashAge = now - flashAt;
    const elapsed = now - since;
    const mode = flashAge < FLASH_LENGTH ? "completion"
      : state.question ? "question" : state.working ? "working" : "idle";
    const questionAge = state.question ? elapsed % QUESTION_PERIOD : Infinity;
    const impact = mode === "completion" || (mode === "question" && questionAge < 980);
    const focused = document.hasFocus();
    const interval = focused ? 32 : 42;
    const impactChanged = impact !== wasImpact;
    const dirty = immediatePaint || impactChanged || views.some(view => view.box &&
      (view.glowDirty || view.figure.dataset.wfWeaponMode !== mode));
    const drawWeapon = dirty || (impact && now - lastPaint >= interval - 3);
    const windInterval = focused ? FOCUSED_WIND_INTERVAL : UNFOCUSED_WIND_INTERVAL;
    const windDelta = now - lastWindPaint;
    const drawWind = dirty || (impact && drawWeapon) || windDelta >= windInterval - 3;
    if (drawWind) {
      // Keep the motion phase advancing between frames and hold it while hidden.
      if (Number.isFinite(windDelta)) windSeconds += windDelta / 1000;
      lastWindPaint = now;
    }
    if (drawWeapon) lastPaint = now;
    immediatePaint = false;
    wasImpact = impact;
    if (drawWind || drawWeapon) {
      const strength = impact ? weaponEnergy(state, elapsed, flashAge) : state.working ? .44 : .36;
      const flow = impact ? weaponFlow(mode, elapsed, flashAge) : null;
      for (const view of views) {
        if (!view.box) continue;
        const ambientFlow = impact ? "" : state.working || state.question ? "working" : "idle";
        setPresentation(view, true, ambientFlow);
        view.lastWeaponGlow = strength;
        if (drawWind) view.wind?.draw(windSeconds, view.box.visibleFraction, strength, flow?.burst ?? 0);
        if (drawWeapon) paintWeapon(view, strength, mode, now / 1000, flow);
        view.glowDirty = false;
      }
    }
    const nextWind = lastWindPaint + windInterval;
    const nextCue = impact ? lastPaint + interval : now + (QUESTION_PERIOD - questionAge);
    startPaint(false, Math.min(nextWind, state.question || impact ? nextCue : Infinity));
  }

  function updateStatus() {
    const status = document.querySelector(STATUS);
    const next = {
      working: !!status?.hasAttribute("data-wf-activity-working"),
      question: !!status?.hasAttribute("data-wf-activity-question"),
    };
    if (state.question !== next.question || state.working !== next.working) {
      state = next;
      since = performance.now();
      startPaint(true);
    }
  }

  const resize = new ResizeObserver(queueLayout);
  const observer = new MutationObserver(records => {
    if (records.some(record => record.attributeName?.startsWith("data-wf-activity-") ||
        [...record.addedNodes, ...record.removedNodes].some(node => node instanceof Element && node.matches(STATUS)))) {
      updateStatus();
    }
    if (records.some(record => record.attributeName?.startsWith("data-app-shell-") ||
        [...record.addedNodes, ...record.removedNodes].some(node => node instanceof Element &&
          (node.matches(`${TIMELINE}, ${COMPOSER}`) || node.querySelector(`${TIMELINE}, ${COMPOSER}`))))) queueLayout();
  });
  observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: [
    "data-app-shell-active-page", "data-app-shell-sidebar-open", "data-wf-activity-working", "data-wf-activity-question"
  ] });
  const preference = new MutationObserver(() => startPaint(true));
  preference.observe(root, { attributes: true, attributeFilter: ["data-reduced-motion"] });
  ctx.on(window, "resize", queueLayout);
  ctx.on(window, "focus", () => { queueLayout(); updateStatus(); startPaint(true); });
  ctx.on(document, "visibilitychange", () => startPaint(true));
  ctx.on(reduced, "change", () => startPaint(true));
  ctx.on(window, "woodfish-thread-updated", () => {
    pendingFlashes += 1;
    startPaint(true);
  });

  Promise.all(views.map(async view => {
    const { art, spec } = view;
    art.crossOrigin = "anonymous";
    art.src = ASSET_ROOT + spec.image;
    await art.decode();
  })).then(() => {
    if (disposed) return;
    assetsReady = true;
    root.setAttribute("data-wf-shuangsha-ready", "");
    updateStatus();
    layout();
  }).catch(error => ctx.log(`双煞立绘加载失败: ${error.name}`));

  return { dispose() {
    disposed = true;
    observer.disconnect();
    preference.disconnect();
    resize.disconnect();
    cancelAnimationFrame(layoutFrame);
    stopPaint();
    root.removeAttribute("data-wf-shuangsha-ready");
    for (const view of views) {
      view.flowAnimation?.cancel();
      view.wind?.dispose();
      view.figure.remove();
    }
  } };
};
