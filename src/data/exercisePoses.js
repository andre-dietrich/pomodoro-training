// Joint positions in illustration units. Parts are ordered back to front.
// An optional third coordinate rotates the head, shoe or hand in degrees.
// Arrowheads point up at 0°, right at 90°.
const arm = (shoulder, elbow, hand, grip, far = false) => ({ type: "arm", shoulder, elbow, hand, grip, far });
const leg = (hip, knee, foot, far = false) => ({ type: "leg", hip, knee, foot, far });
const body = (shoulder, hip, head, front = false) => ({ type: "body", shoulder, hip, head, front });
const bar = (d) => ({ type: "bar", d });
const ground = "M32 232H190";
const up = (x, y, length) => [`M${x} ${y + length}V${y}`, x, y, 0];
const down = (x, y, length) => [`M${x} ${y - length}V${y}`, x, y, 180];

export function defaultVariation(exercise) {
  return exercise.variations.find((v) => v.id === "standard" || v.id === "pronated") ?? exercise.variations[0];
}

function frontStance(x, y, spread = 19) {
  return [-1, 1].map((side) =>
    leg([x + side * 10, y], [x + (side * (spread + 10)) / 2, y + 52], [x + side * spread, y + 104, 0, side]),
  );
}

function shoulders(id, target) {
  const press = id === "dumbbell_shoulder_press";
  const y = press ? 90 : 52;
  const arms = [-1, 1].map((side) => {
    const point = (dx, dy) => [120 + side * dx, y + dy];
    if (press)
      return target
        ? arm(point(21, 0), point(24, -36), point(24, -70), "weight")
        : arm(point(21, 0), point(51, 22), point(51, -12), "weight");
    return target
      ? arm(point(21, 0), point(57, 0), point(91, 6), "disc")
      : arm(point(21, 0), point(33, 34), point(37, 68), "disc");
  });
  return {
    box: press ? "36 0 168 280" : "8 0 224 242",
    floor: `M50 ${y + 180}H190`,
    parts: [...frontStance(120, y + 66), body([120, y], [120, y + 66], [120, y - 29], true), ...arms],
    arrows: press
      ? [up(58, 21, 35), up(182, 21, 35)]
      : [
          ["M62 124Q32 109 26 80", 26, 80, -13],
          ["M178 124Q208 109 214 80", 214, 80, 13],
        ],
  };
}

function goblet(target) {
  const y = target ? 103 : 52;
  const legs = target
    ? [-1, 1].map((s) => leg([110 + s * 10, 169], [110 + s * 42, 169], [110 + s * 34, 222, 0, s]))
    : frontStance(110, 118, 34);
  return {
    box: "20 0 180 242",
    floor: ground,
    parts: [
      ...legs,
      body([110, y], [110, y + 66], [110, y - 29], true),
      { type: "goblet", point: [110, y + 4] },
      ...[-1, 1].map((s) => arm([110 + s * 22, y], [110 + s * 26, y + 34], [110 + s * 12, y + 7])),
    ],
    arrows: [down(40, 166, 54), down(180, 166, 54)],
  };
}

function hinge(single, target) {
  const hip = target ? [91, 124] : [117, 118];
  const shoulder = target ? [150, 97] : [117, 52];
  const farLeg = single
    ? target
      ? leg(hip, [42, 142], [-6, 161, 70], true)
      : leg(hip, [102, 169], [90, 222], true)
    : leg(hip, target ? [132, 172] : [132, 170], [132, 222], true);
  const hands = target
    ? [
        [155, 165],
        [135, 168],
      ]
    : [
        [150, 120],
        [131, 122],
      ];
  return {
    box: single ? "-22 0 222 242" : "34 0 168 242",
    floor: single ? "M18 232H185" : "M49 232H188",
    parts: [
      farLeg,
      arm(shoulder, target ? [157, 131] : [136, 86], hands[0], single ? null : "disc", true),
      leg(hip, target ? [113, 173] : [121, 170], [115, 222]),
      body(shoulder, hip, target ? [177, 86, 64] : [119, 23]),
      arm(shoulder, target ? [141, 132] : [119, 87], hands[1], single ? null : "disc"),
    ],
    arrows: [single ? ["M58 199Q30 192 15 172", 15, 172, -38] : ["M72 126H45", 45, 126, -90]],
    guide: "M80 107L151 74",
  };
}

function splitSquat(target) {
  const hip = target ? [100, 166] : [122, 119];
  const [x, y] = hip;
  const shoulder = [x + 12, y - 65];
  return {
    box: "0 0 204 242",
    floor: "M4 232H201",
    supports: [[8, 182, 53, 50]],
    parts: [
      leg(hip, target ? [73, 208] : [91, 161], [38, 181, 157], true),
      arm(shoulder, [x + 24, y - 31], [x + 25, y + 3], "disc", true),
      leg(hip, target ? [153, 171] : [144, 169], [142, 222]),
      body(shoulder, hip, [x + 19, y - 94, 6]),
      arm(shoulder, [x + 4, y - 31], [x - 3, y + 3], "disc"),
    ],
    arrows: [down(63, 144, 51)],
  };
}

function row(target) {
  return {
    box: "0 22 212 179",
    floor: "M8 192H205",
    supports: [[12, 132, 174, 60]],
    parts: [
      leg([87, 73], [83, 124], [33, 131, 159], true),
      arm([160, 66], [162, 97], [165, 126], "palm", true),
      leg([88, 73], [91, 128], [76, 182]),
      body([153, 67], [88, 73], [182, 65, 84]),
      target ? arm([148, 67], [114, 48], [115, 83], "weight") : arm([148, 67], [142, 103], [136, 138], "weight"),
    ],
    arrows: [["M133 128Q118 123 116 102", 116, 102, -8]],
    guide: "M77 40L147 33",
  };
}

function bench(target) {
  return {
    box: "4 4 224 162",
    floor: "M11 157H220",
    supports: [[14, 103, 127, 54]],
    parts: [
      leg([124, 89], [177, 92], [190, 147], true),
      arm([71, 88], target ? [73, 52] : [92, 105], target ? [75, 17] : [92, 70], "disc", true),
      leg([119, 89], [170, 94], [170, 147]),
      body([55, 88], [119, 89], [29, 90, -90]),
      target ? arm([55, 88], [55, 52], [55, 17], "disc") : arm([55, 88], [78, 112], [78, 77], "disc"),
    ],
    arrows: [up(115, 19, 49)],
  };
}

function thrust(target) {
  const hip = target ? [120, 86] : [104, 125];
  return {
    box: "0 40 222 120",
    floor: "M5 148H218",
    supports: [[9, 101, 54, 47]],
    parts: [
      leg(hip, target ? [184, 86] : [148, 95], [185, 138], true),
      leg(hip, target ? [173, 86] : [142, 88], [173, 138]),
      body(target ? [54, 86] : [50, 87], hip, target ? [26, 81, -68] : [28, 69, -39]),
      arm(target ? [54, 86] : [50, 87], target ? [88, 77] : [87, 93], target ? [119, 75] : [114, 114]),
    ],
    arrows: [up(116, 109, 28)],
    guide: "M55 60H174",
  };
}

function pull(variation, target) {
  const archer = variation.id === "progression_3";
  const x = target && archer ? 91 : 120;
  const y = target ? 54 : archer ? 102 : 112;
  const grip = archer ? 64 : 38;
  const parts = [...frontStance(x, y + 66, 10), body([x, y], [x, y + 66], [x, y - 29], true), bar("M29 44H211")];
  if (variation.assistance_type === "band") {
    parts.push({
      type: "band",
      d: `M97 44L101 ${y + 179}Q111 ${y + 185} 122 ${y + 179}L99 44`,
      width: { strong: 5, medium: 3.5, light: 2 }[variation.assistance_level],
    });
  }
  for (const side of [-1, 1]) {
    const hand = [120 + side * grip, 44];
    const elbow =
      target && !(archer && side === 1) ? [x + side * 42, y + 25] : [(hand[0] + x + side * 21) / 2, (y + 44) / 2];
    parts.push(arm([x + side * 21, y], elbow, hand));
  }
  return { box: "15 0 210 306", parts, arrows: [archer ? ["M171 126L141 80", 141, 80, -33] : up(188, 69, 55)] };
}

function hanging(variation, target) {
  const toes = target && variation.id === "progression_3";
  const shoulder = toes ? [66, 76] : [104, 88];
  const hip = toes ? [53, 139] : [104, 154];
  const positions = {
    regression: [
      [156, 154],
      [150, 206, 35],
    ],
    standard: [
      [146, 123],
      [146, 175, 40],
    ],
    progression_1: [
      [156, 150],
      [207, 162, 70],
    ],
    progression_2: [
      [156, 154],
      [208, 154, 83],
    ],
    progression_3: [
      [81, 90],
      [110, 38, -87],
    ],
  };
  const [knee, foot] = target
    ? positions[variation.id]
    : [
        [104, 206],
        [104, 258, 41],
      ];
  return {
    box: "26 0 216 288",
    parts: [
      bar("M75 18H146"),
      arm(shoulder, [115, 51], [124, 18], null, true),
      body(shoulder, hip, toes ? [64, 49, 35] : [107, 59]),
      arm(shoulder, toes ? [78, 48] : [98, 52], [93, 18]),
      leg(hip, [knee[0] + 9, knee[1] + 4], [foot[0] + 9, foot[1] + 4, foot[2]], true),
      leg(hip, knee, foot),
    ],
    arrows: [toes ? ["M159 144Q174 75 140 40", 140, 40, -41] : ["M143 253Q187 234 190 190", 190, 190, 8]],
  };
}

function calf(variation, target) {
  const step = variation.elevation_cm > 0;
  const rail = variation.difficulty_rank <= 3;
  const x = target ? 117 : 105;
  const y = target ? 39 : step ? 58 : 52;
  const hip = [x, y + 66];
  const shoulder = [x, y];
  return {
    box: "26 -12 180 266",
    floor: step ? "M27 244H205" : ground,
    supports: [...(rail ? [[154, 113, 36, step ? 131 : 119]] : []), ...(step ? [[119, 232, 33, 12]] : [])],
    parts: [
      leg(hip, [x - 9, y + 117], [x - 53, y + 145, 71], true),
      rail
        ? arm(shoulder, [x + 35, y + 18], [175, 107], "palm", true)
        : arm(shoulder, [x + 15, y + 32], [x + 14, y + 66], null, true),
      leg(hip, [x, y + 118], [x, y + 170, target ? 52 : step ? -19 : 0]),
      body(shoulder, hip, [x + 3, y - 29]),
      variation.id === "regression"
        ? arm(shoulder, [x + 28, y + 25], [158, 107], "palm")
        : arm(shoulder, [x - 15, y + 31], [x - 7, y + 65]),
    ],
    arrows: [up(94, 196, 33)],
  };
}

function push(variation, target) {
  if (variation.id === "progression_3") {
    // Top view shows the lateral shift and the extended assisting arm.
    const x = target ? 149 : 120;
    return {
      box: "24 0 192 214",
      parts: [
        leg([x - (target ? 24 : 10), 105], [target ? 113 : 106, 145], [101, 186, 70], true),
        leg([x + (target ? -3 : 10), 105], [target ? 145 : 137, 145], [143, 186, 70], true),
        { type: "back", point: [x, 44, target ? 13 : 0] },
        arm([x - 22, 44], target ? [92, 48] : [69, 48], [55, 52, -90], "palm"),
        arm([x + 22, 48], target ? [194, 76] : [171, 48], [185, 52, -90], "palm"),
      ],
      arrows: [["M76 22H117", 117, 22, 90]],
    };
  }
  const incline = variation.id === "regression";
  const deficit = variation.id === "progression_2";
  const handY = incline ? 96 : deficit ? 173 : 189;
  const toeY = variation.id === "progression_1" ? 163 : 195;
  const handX = incline ? 147 : 181;
  const ankle = [24, toeY - 19, 87];
  const shoulder = [handX + (target ? 24 : incline ? -22 : 0), handY - (target ? (deficit ? 14 : 32) : 70)];
  const along = (fraction) => ankle.slice(0, 2).map((v, i) => v + (shoulder[i] - v) * fraction);
  const tilt = (Math.atan2(shoulder[1] - ankle[1], shoulder[0] - ankle[0]) * 180) / Math.PI + 90;
  const elbow = target ? [handX - 5, handY - 35] : [(handX + shoulder[0]) / 2, handY - 35];
  return {
    box: incline ? "0 -27 222 230" : "0 74 260 132",
    floor: incline ? "M5 195H215" : "M5 195H243",
    supports: incline ? [[137, 102, 72, 93]] : deficit ? [[172, 179, 33, 16]] : toeY < 195 ? [[6, 163, 43, 32]] : [],
    parts: [
      arm(shoulder, [elbow[0] + 12, elbow[1]], [handX + 12, handY], "palm", true),
      leg(along(0.61), along(0.31), ankle),
      body(shoulder, along(0.61), [...along(1.17), tilt]),
      arm(shoulder, elbow, [handX, handY], "palm"),
    ],
    arrows: [incline ? down(105, 54, 35) : down(handX - 42, handY - 75, 29)],
    guide: deficit ? undefined : `M24 ${ankle[1] - 28}L${shoulder[0] - 18} ${shoulder[1] - 28}`,
  };
}

export function getPose(exercise, variation, target) {
  const v = variation ?? defaultVariation(exercise);
  switch (exercise.id) {
    case "dumbbell_bench_press":
      return bench(target);
    case "pull_up":
      return pull(v, target);
    case "bulgarian_split_squat":
      return splitSquat(target);
    case "dumbbell_row":
      return row(target);
    case "dumbbell_romanian_deadlift":
      return hinge(false, target);
    case "single_leg_romanian_deadlift":
      return hinge(true, target);
    case "dumbbell_shoulder_press":
    case "lateral_raise":
      return shoulders(exercise.id, target);
    case "push_up":
      return push(v, target);
    case "goblet_squat":
      return goblet(target);
    case "hip_thrust":
      return thrust(target);
    case "hanging_knee_raise":
      return hanging(v, target);
    case "single_leg_calf_raise":
      return calf(v, target);
  }
}
