const width = 600;
const rows = [-360, -285, -210, -140, -70, 75, 150, 225, 300, 365];
const streets = Array.from({ length: 13 }, (_, index) => (index - 6) * 90);
const districts = [
  [-410, -240, "Frazer Town"],
  [-130, -240, "Ulsoor"],
  [130, -240, "Indiranagar"],
  [410, -240, "Halasuru"],
  [-410, 230, "Richmond Town"],
  [-130, 230, "Ashok Nagar"],
  [130, 230, "Domlur"],
  [410, 230, "Kodihalli"],
];
const colors = ["#c6f24e", "#b48cff", "#ff9b45", "#8d9088"];
const depots = [
  [-180, -210],
  [360, -285],
  [90, 150],
  [-360, 225],
];
export const homeCamera = { yaw: -0.32, pitch: 0.98, zoom: 1.34, x: 10, y: -4 };
export const between = (value, min, max) => Math.min(max, Math.max(min, value));
const turn = Math.PI * 2;
const buildings = [];
const parks = [];

function random(seed) {
  const number = Math.sin(seed * 91.717 + 28.513) * 43758.5453;
  return number - Math.floor(number);
}

for (let col = 0; col < streets.length - 1; col++) {
  for (let row = 0; row < rows.length - 1; row++) {
    if (row === 4) continue;
    const seed = col * 81 + row * 9;
    const x = streets[col] + 8;
    const y = rows[row] + 8;
    const blockHeight = rows[row + 1] - rows[row] - 16;
    if (random(seed) < 0.08) {
      parks.push({ x, y, w: 74, h: blockHeight, seed });
      continue;
    }
    const columns = col < 3 || col > 9 ? 3 : 2;
    const lotWidth = 74 / columns;
    for (let lot = 0; lot < columns * 2; lot++) {
      const noise = random(seed + lot + 1);
      if (noise < 0.06) continue;
      const bx = x + (lot % columns) * lotWidth + 2;
      const by = y + (Math.floor(lot / columns) * blockHeight) / 2 + 2;
      const tower = col >= 5 && col <= 8 && row < 4;
      buildings.push({
        x: bx,
        y: by,
        w: lotWidth - 7 - noise * 4,
        h: blockHeight / 2 - 7 - noise * 3,
        height: tower ? 30 + 88 * noise : 7 + 25 * noise,
        noise,
      });
    }
  }
}

function quad(context, points, fill, stroke) {
  context.beginPath();
  points.forEach(([x, y], index) =>
    index ? context.lineTo(x, y) : context.moveTo(x, y),
  );
  context.closePath();
  context.fillStyle = fill;
  context.fill();
  if (stroke) {
    context.strokeStyle = stroke;
    context.lineWidth = 0.8;
    context.stroke();
  }
}

function line(context, points, color, weight) {
  context.beginPath();
  points.forEach(([x, y], index) =>
    index ? context.lineTo(x, y) : context.moveTo(x, y),
  );
  context.strokeStyle = color;
  context.lineWidth = weight;
  context.stroke();
}

function dot(context, x, y, radius, fill, edge) {
  context.beginPath();
  context.arc(x, y, radius, 0, turn);
  context.fillStyle = fill;
  context.fill();
  if (edge) {
    context.strokeStyle = edge;
    context.lineWidth = 1.4;
    context.stroke();
  }
}

export function drawCity(context, frame, camera, palette, routes, options) {
  const { w, h, elapsed } = frame;
  const { yaw, pitch, zoom, x: centerX, y: centerY } = camera;
  const pane = options.inset && w > 900 ? 260 : 0;
  const focal = Math.min(w - pane, h * 1.7) * 1.15;
  const distance =
    Math.max(
      (1240 * focal) / (w - pane),
      (840 * focal) / (h * (1 + pitch * 0.55)),
    ) / zoom;
  const cy = Math.cos(yaw),
    sy = Math.sin(yaw),
    cp = Math.cos(pitch),
    sp = Math.sin(pitch);
  const eyeX = centerX + distance * sp * sy;
  const eyeY = centerY + distance * sp * cy;

  function project(x, y, z = 0) {
    const dx = x - centerX,
      dy = y - centerY;
    const horizontal = dx * cy - dy * sy;
    const forward = -(dx * sy + dy * cy);
    const depth = distance + forward * sp - z * cp;
    const scale = focal / Math.max(depth, 1);
    return [
      (w + pane) / 2 + horizontal * scale,
      h * (0.51 + pitch * 0.06) - (forward * cp + z * sp) * scale,
      depth,
    ];
  }

  function ground(x0, y0, x1, y1, color) {
    quad(
      context,
      [project(x0, y0), project(x1, y0), project(x1, y1), project(x0, y1)],
      color,
    );
  }

  context.fillStyle = palette.bg;
  context.fillRect(0, 0, w, h);
  ground(-width, -400, width, 410, palette.ground);
  ground(-width, -65, width, 72, palette.park);
  ground(-width, -42, width, 46, palette.water);
  for (let i = 0; i < 4; i++) {
    line(
      context,
      streets.map((x) =>
        project(
          x * 1.11,
          -26 + i * 20 + Math.sin(x / 100 + elapsed / 2300 + i) * 4,
        ),
      ),
      palette.ripple,
      1,
    );
  }
  rows.forEach((y, index) =>
    ground(
      -width + 8,
      y - 4,
      width - 8,
      y + 4,
      index === 2 || index === 7 ? palette.bridge : palette.road,
    ),
  );
  streets.forEach((x, index) => {
    const size = index === 6 ? 8 : 5;
    ground(x - size, -390, x + size, -69, palette.road);
    ground(x - size, 74, x + size, 395, palette.road);
    if ([2, 6, 10].includes(index))
      ground(x - size, -70, x + size, 75, palette.bridge);
  });

  parks.forEach(({ x, y, w, h, seed }) => {
    ground(x, y, x + w, y + h, palette.park);
    for (let i = 0; i < 9; i++) {
      const [px, py] = project(
        x + 6 + random(seed + i + 1) * (w - 12),
        y + 6 + random(seed + i + 40) * (h - 12),
        3,
      );
      dot(context, px, py, 2 + random(seed + i + 71) * 3, palette.tree);
    }
  });

  if (options.buildings) {
    const ordered = buildings
      .map((building) => [
        project(building.x + building.w / 2, building.y + building.h / 2)[2],
        building,
      ])
      .sort((a, b) => b[0] - a[0]);
    for (const [depth, building] of ordered) {
      if (depth < 50) continue;
      const { x, y, w, h, height, noise } = building;
      const growth = options.reduced
        ? 1
        : between((elapsed - 170 - Math.hypot(x, y) * 0.65) / 630, 0, 1);
      const raised = height * (1 - (1 - growth) ** 3) * (options.flat ? 0 : 1);
      const base = [
        project(x, y),
        project(x + w, y),
        project(x + w, y + h),
        project(x, y + h),
      ];
      const roof = [
        project(x, y, raised),
        project(x + w, y, raised),
        project(x + w, y + h, raised),
        project(x, y + h, raised),
      ];
      [
        [eyeY < y, 0, 1, palette.sideA],
        [eyeX > x + w, 1, 2, palette.sideB],
        [eyeY > y + h, 2, 3, palette.sideC],
        [eyeX < x, 3, 0, palette.sideD],
      ].forEach(([visible, a, b, color]) => {
        if (!visible || !raised) return;
        quad(context, [base[a], base[b], roof[b], roof[a]], color);
        if (raised < 34 || options.light) return;
        for (let floor = 12; floor < raised - 6; floor += 13) {
          if ((floor + Math.floor(noise * 10)) % 3 === 0) continue;
          const t = floor / raised;
          const left = base[a].map(
            (point, index) => point + (roof[a][index] - point) * t,
          );
          const right = base[b].map(
            (point, index) => point + (roof[b][index] - point) * t,
          );
          line(
            context,
            [
              [
                left[0] + (right[0] - left[0]) * 0.15,
                left[1] + (right[1] - left[1]) * 0.15,
              ],
              [
                right[0] + (left[0] - right[0]) * 0.16,
                right[1] + (left[1] - right[1]) * 0.16,
              ],
            ],
            palette.window,
            0.8,
          );
        }
      });
      quad(context, roof, palette.roof, palette.edge);
    }
  }

  if (options.labels) {
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillStyle = palette.label;
    context.font = "600 12px Geist, sans-serif";
    districts.forEach(([x, y, label]) => {
      const [px, py] = project(x, y, 1);
      context.fillText(label.toUpperCase(), px, py);
    });
    const [x, y] = project(-365, 0);
    context.font = "italic 500 11px Geist, sans-serif";
    context.fillText("Route district", x, y);
  }

  const gradient = context.createRadialGradient(
    w / 2,
    h / 2,
    Math.min(w, h) * 0.32,
    w / 2,
    h / 2,
    Math.max(w, h) * 0.77,
  );
  gradient.addColorStop(0, "transparent");
  gradient.addColorStop(1, palette.bg);
  context.fillStyle = gradient;
  context.fillRect(0, 0, w, h);

  return routes.map((route, index) => {
    const [startX, startY] = depots[index % depots.length];
    const crossX = streets[(index * 4 + 2) % streets.length];
    const destinationY = rows[(index * 3 + 2) % rows.length];
    const destinationX = streets[(index * 3 + 8) % streets.length];
    const path = [
      [startX, startY],
      [crossX, startY],
      [crossX, destinationY],
      [destinationX, destinationY],
    ];
    const ratio = between(route.done / Math.max(route.stops, 1), 0, 1);
    const position = ratio * (path.length - 1);
    const segment = Math.min(Math.floor(position), path.length - 2);
    const point = path[segment].map(
      (value, axis) =>
        value + (path[segment + 1][axis] - value) * (position - segment),
    );
    const active = options.selected === route.id;
    const color =
      route.status === "On route"
        ? colors[0]
        : route.status === "Complete"
          ? colors[2]
          : colors[3];
    context.globalAlpha = options.selected && !active ? 0.42 : 1;
    if (options.routes) {
      line(
        context,
        path.map(([x, y]) => project(x, y, 1)),
        color + (active ? "b8" : "48"),
        active ? 2.5 : 1.5,
      );
      path.slice(1).forEach(([x, y]) => {
        const [px, py] = project(x, y, 2);
        dot(context, px, py, 2.1, color, palette.bg);
      });
    }
    const [baseX, baseY] = project(startX, startY);
    dot(
      context,
      baseX,
      baseY,
      10 + (options.reduced ? 0 : (elapsed % 1900) / 380),
      color + "14",
      color + "45",
    );
    const [x, y] = project(point[0], point[1], 8);
    dot(context, x, y, active ? 13 : 9, color + "36");
    dot(context, x, y, active ? 6 : 4.4, color, palette.bg);
    if (options.labels) {
      const [px, py] = project(startX, startY, 40);
      const label = `${route.id} · Van ${route.van}`;
      context.font = "500 10px Geist Mono, monospace";
      const labelWidth = context.measureText(label).width + 14;
      context.beginPath();
      context.roundRect(px - labelWidth / 2, py - 12, labelWidth, 18, 8);
      context.fillStyle = palette.chip;
      context.fill();
      context.fillStyle = palette.chipInk;
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(label, px, py - 3);
    }
    context.globalAlpha = 1;
    return { id: route.id, x, y };
  });
}
