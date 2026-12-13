import './style.css';

import {
  Engine,
  Scene,
  Vector3,
  Color3,
  Color4,
  HemisphericLight,
  DirectionalLight,
  FreeCamera,
  Mesh,
  MeshBuilder,
  StandardMaterial,
  PBRMaterial,
  VertexData,
  VertexBuffer,
  TransformNode,
  DynamicTexture,
  ShadowGenerator,
  Texture,
  HDRCubeTexture,
} from '@babylonjs/core';

// =============================================
// TRACKFORGE RACING
// ASSET-DRIVEN ENVIRONMENT ENGINE
// =============================================

const canvas = document.getElementById('gameCanvas') as HTMLCanvasElement;

const engine = new Engine(canvas, true, {
  antialias: true,
  adaptToDeviceRatio: true,
  stencil: true,
});

engine.setHardwareScalingLevel(1);

const scene = new Scene(engine);

scene.clearColor = new Color4(0.55, 0.72, 0.85, 1);

scene.fogMode = Scene.FOGMODE_EXP2;
scene.fogDensity = 0.0012;
scene.fogColor = new Color3(0.55, 0.72, 0.85);

// =============================================
// CAMERA
// =============================================

const camera = new FreeCamera(
  'mainCamera',
  new Vector3(0, 9, -24),
  scene
);

camera.setTarget(new Vector3(0, 2, 35));
camera.fov = 0.9;
camera.minZ = 0.1;

scene.activeCamera = camera;

// =============================================
// HDRI ENVIRONMENT
// =============================================

console.log('TRACKFORGE: Loading HDR environment...');

const hdri = new HDRCubeTexture(
  '/assets/environment/hdri/cloud_layers_2k.hdr',
  scene,
  512,
  false,
  true,
  false,
  true,

  // Successful loading
  () => {
    console.log('TRACKFORGE: HDRI LOADED SUCCESSFULLY');
    console.log('HDRI ready:', hdri.isReady());
  },

  // Loading failure
  (message, exception) => {
    console.error('TRACKFORGE: HDRI FAILED TO LOAD');
    console.error(message, exception);
  }
);

scene.environmentTexture = hdri;
scene.environmentIntensity = 1.0;

// Create actual HDR skybox

const skybox = scene.createDefaultSkybox(
  hdri,
  true,
  1000,
  0
);

if (skybox) {
  skybox.isPickable = false;
  skybox.infiniteDistance = true;
  skybox.renderingGroupId = 0;
}

console.log('TRACKFORGE: HDRI environment initialized');

// =============================================
// LIGHTING
// =============================================

const ambient = new HemisphericLight(
  'ambientLight',
  new Vector3(0, 1, 0),
  scene
);

ambient.intensity = 0.7;
ambient.groundColor = new Color3(0.3, 0.34, 0.27);

const sunlight = new DirectionalLight(
  'sunlight',
  new Vector3(-0.5, -1, 0.35),
  scene
);

sunlight.position = new Vector3(40, 80, -30);
sunlight.intensity = 2.0;

const shadows = new ShadowGenerator(2048, sunlight);

shadows.useBlurExponentialShadowMap = true;
shadows.blurKernel = 16;
shadows.setDarkness(0.25);

// =============================================
// GRASS TEXTURE
// =============================================

function createGrassTexture() {
  const texture = new DynamicTexture(
    'grassTexture',
    { width: 512, height: 512 },
    scene,
    false
  );

  const ctx = texture.getContext();

  ctx.fillStyle = '#416d32';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 14000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;

    const shade = Math.floor(65 + Math.random() * 65);

    ctx.fillStyle = `rgba(${shade - 30},${shade},${shade - 35},0.45)`;

    ctx.fillRect(x, y, 1 + Math.random() * 3, 2);
  }

  texture.update();

  texture.uScale = 24;
  texture.vScale = 24;

  return texture;
}

// =============================================
// TERRAIN
// =============================================

const terrain = MeshBuilder.CreateGround(
  'terrain',
  {
    width: 600,
    height: 600,
    subdivisions: 180,
  },
  scene
);

const terrainPositions = terrain.getVerticesData(
  VertexBuffer.PositionKind
)!;

function roadCenter(z: number) {
  const t = Math.max(0, Math.min(1, z / 180));

  return (
    Math.sin(t * Math.PI * 2) * 14 +
    Math.sin(t * Math.PI * 4) * 3
  );
}

for (let i = 0; i < terrainPositions.length; i += 3) {
  const x = terrainPositions[i];
  const z = terrainPositions[i + 2];

  const distance = Math.abs(x - roadCenter(z));

  const hill =
    Math.sin(x * 0.025 + z * 0.012) * 3 +
    Math.cos(z * 0.018 - x * 0.01) * 2 +
    Math.sin(x * 0.045 + z * 0.03) * 1.2;

  const blend = Math.max(
    0,
    Math.min(1, (distance - 12) / 45)
  );

  terrainPositions[i + 1] = hill * blend;
}

terrain.updateVerticesData(
  VertexBuffer.PositionKind,
  terrainPositions
);

terrain.refreshBoundingInfo();

const terrainNormals: number[] = [];

VertexData.ComputeNormals(
  Array.from(terrainPositions),
  terrain.getIndices()!,
  terrainNormals
);

terrain.updateVerticesData(
  VertexBuffer.NormalKind,
  new Float32Array(terrainNormals)
);

const terrainMaterial = new StandardMaterial(
  'terrainMaterial',
  scene
);

terrainMaterial.diffuseTexture = createGrassTexture();
terrainMaterial.specularColor = new Color3(0.04, 0.04, 0.04);

terrain.material = terrainMaterial;
terrain.receiveShadows = true;

// =============================================
// REAL PBR ASPHALT MATERIAL
// =============================================

function createRoadMaterial() {
  const material = new PBRMaterial(
    'realAsphaltMaterial',
    scene
  );

  // Actual asphalt color map.

  const colorTexture = new Texture(
    '/assets/roads/asphalt/Asphalt010_2K-JPG_Color.jpg',
    scene,
    false,
    false
  );

  // Actual asphalt normal map.

  const normalTexture = new Texture(
    '/assets/roads/asphalt/Asphalt010_2K-JPG_NormalGL.jpg',
    scene,
    false,
    false
  );

  material.albedoTexture = colorTexture;
  material.bumpTexture = normalTexture;

  material.bumpTexture.level = 0.7;

  // Asphalt is a non-metallic, rough surface.

  material.metallic = 0;
  material.microSurface = 0.12;

  material.albedoColor = Color3.White();
  material.reflectivityColor = new Color3(0.08, 0.08, 0.08);

  material.usePhysicalLightFalloff = true;

  material.backFaceCulling = false;

  return material;
}

const asphaltMaterial = createRoadMaterial();

// =============================================
// ROAD GENERATOR
// =============================================

const roadPoints: Vector3[] = [];

function createRoad() {
  const segments = 360;
  const length = 180;

  const left: Vector3[] = [];
  const right: Vector3[] = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const z = t * length;

    const x = roadCenter(z);

    roadPoints.push(new Vector3(x, 0.12, z));
  }

  for (let i = 0; i < roadPoints.length; i++) {
    const previous = roadPoints[Math.max(0, i - 1)];
    const next = roadPoints[Math.min(segments, i + 1)];

    const direction = next.subtract(previous).normalize();

    const normal = new Vector3(
      -direction.z,
      0,
      direction.x
    );

    left.push(roadPoints[i].add(normal.scale(5)));
    right.push(roadPoints[i].subtract(normal.scale(5)));
  }

  const positions: number[] = [];
  const indices: number[] = [];
  const uvs: number[] = [];

  for (let i = 0; i <= segments; i++) {
    positions.push(
      left[i].x, left[i].y, left[i].z,
      right[i].x, right[i].y, right[i].z
    );

    uvs.push(0, i / 20, 1, i / 20);

    if (i < segments) {
      const current = i * 2;

      indices.push(
        current,
        current + 1,
        current + 2,

        current + 1,
        current + 3,
        current + 2
      );
    }
  }

  const road = new Mesh('asphaltRoad', scene);

  const data = new VertexData();

  data.positions = positions;
  data.indices = indices;
  data.uvs = uvs;
  data.normals = [];

  VertexData.ComputeNormals(
    positions,
    indices,
    data.normals
  );

  data.applyToMesh(road);

  // Apply downloaded PBR material.

  road.material = asphaltMaterial;

  road.receiveShadows = true;

  // ==========================================
  // ROAD EDGES
  // ==========================================

  const leftEdge = MeshBuilder.CreateLines(
    'leftEdge',
    { points: left },
    scene
  );

  const rightEdge = MeshBuilder.CreateLines(
    'rightEdge',
    { points: right },
    scene
  );

  leftEdge.color = new Color3(0.95, 0.95, 0.9);
  rightEdge.color = new Color3(0.95, 0.95, 0.9);

  // ==========================================
  // CENTRE MARKINGS
  // ==========================================

  for (let i = 0; i < segments; i += 12) {
    const end = Math.min(i + 6, segments);

    const marking = MeshBuilder.CreateLines(
      `centreMarking_${i}`,
      {
        points: [
          new Vector3(
            roadPoints[i].x,
            0.145,
            roadPoints[i].z
          ),
          new Vector3(
            roadPoints[end].x,
            0.145,
            roadPoints[end].z
          ),
        ],
      },
      scene
    );

    marking.color = new Color3(0.95, 0.92, 0.78);
  }
}

createRoad();

// =============================================
// VEGETATION SYSTEM
// =============================================

const vegetation = new TransformNode(
  'vegetation',
  scene
);

const trunkMaterial = new StandardMaterial(
  'trunkMaterial',
  scene
);

trunkMaterial.diffuseColor = new Color3(0.24, 0.13, 0.065);

const leafMaterials = [
  new StandardMaterial('leaf1', scene),
  new StandardMaterial('leaf2', scene),
  new StandardMaterial('leaf3', scene),
];

leafMaterials[0].diffuseColor = new Color3(0.055, 0.25, 0.07);
leafMaterials[1].diffuseColor = new Color3(0.10, 0.34, 0.08);
leafMaterials[2].diffuseColor = new Color3(0.16, 0.39, 0.10);

// =============================================
// BROADLEAF TREES
// =============================================

function createBroadleafTree(
  x: number,
  z: number,
  scale: number
) {
  const group = new TransformNode(
    'broadleafTree',
    scene
  );

  group.position = new Vector3(x, 0, z);
  group.scaling.setAll(scale);

  const trunk = MeshBuilder.CreateCylinder(
    'trunk',
    {
      height: 7,
      diameterTop: 0.25,
      diameterBottom: 0.7,
    },
    scene
  );

  trunk.position.y = 3.5;
  trunk.material = trunkMaterial;
  trunk.parent = group;

  shadows.addShadowCaster(trunk);

  const canopyPositions = [
    [0, 7.5, 0],
    [-1.8, 7, 0.2],
    [1.8, 7.2, -0.3],
    [0.3, 9, 0.4],
  ];

  canopyPositions.forEach((position, index) => {
    const canopy = MeshBuilder.CreateSphere(
      'canopy',
      {
        diameter: 4.2 + Math.random() * 1.5,
        segments: 12,
      },
      scene
    );

    canopy.position = new Vector3(
      position[0],
      position[1],
      position[2]
    );

    canopy.material =
      leafMaterials[index % leafMaterials.length];

    canopy.parent = group;

    shadows.addShadowCaster(canopy);
  });

  group.parent = vegetation;
}

// =============================================
// PALM TREES
// =============================================

function createPalmTree(
  x: number,
  z: number,
  scale: number
) {
  const group = new TransformNode(
    'palmTree',
    scene
  );

  group.position = new Vector3(x, 0, z);
  group.scaling.setAll(scale);

  const trunk = MeshBuilder.CreateCylinder(
    'palmTrunk',
    {
      height: 11,
      diameterTop: 0.22,
      diameterBottom: 0.65,
      tessellation: 10,
    },
    scene
  );

  trunk.position.y = 5.5;
  trunk.material = trunkMaterial;
  trunk.parent = group;

  shadows.addShadowCaster(trunk);

  for (let i = 0; i < 9; i++) {
    const angle = (i / 9) * Math.PI * 2;

    const directionX = Math.cos(angle);
    const directionZ = Math.sin(angle);

    const path: Vector3[] = [];

    for (let j = 0; j <= 12; j++) {
      const t = j / 12;

      const radius = t * 5;

      path.push(
        new Vector3(
          directionX * radius,
          11 - t * t * 2.5,
          directionZ * radius
        )
      );
    }

    const frond = MeshBuilder.CreateTube(
      'palmFrond',
      {
        path,
        radius: 0.11,
        tessellation: 6,
      },
      scene
    );

    frond.material = leafMaterials[
      i % leafMaterials.length
    ];

    frond.parent = group;

    shadows.addShadowCaster(frond);
  }

  group.parent = vegetation;
}

// =============================================
// VEGETATION PLACEMENT
// =============================================

function createEnvironment() {
  for (let z = -20; z < 205; z += 9) {
    for (const side of [-1, 1]) {
      const offset = 15 + Math.random() * 15;

      const x = roadCenter(z) + side * offset;

      if (Math.random() > 0.48) {
        createPalmTree(
          x,
          z + Math.random() * 5,
          0.75 + Math.random() * 0.55
        );
      } else {
        createBroadleafTree(
          x,
          z + Math.random() * 5,
          0.8 + Math.random() * 0.7
        );
      }

      for (let j = 0; j < 2; j++) {
        const backgroundX =
          roadCenter(z) +
          side * (35 + Math.random() * 35);

        createBroadleafTree(
          backgroundX,
          z + Math.random() * 9,
          0.9 + Math.random() * 1.1
        );
      }
    }
  }
}

createEnvironment();

// =============================================
// RENDERING
// =============================================

engine.runRenderLoop(() => {
  scene.render();
});

window.addEventListener('resize', () => {
  engine.resize();
});

console.log(
  'TRACKFORGE RACING — ASSET-DRIVEN ENVIRONMENT ONLINE'
);