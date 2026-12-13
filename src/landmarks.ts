export interface CameraPreset {
  id: string;
  label: string;
  keyHint: string;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
  landmarkId?: string;
}

export interface LandmarkInfo {
  id: string;
  title: string;
  area: string;
  position: [number, number, number]; // Three.js Y-up coords (= Blender [x, z, -y])
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
  summary: string;
  source: string;
}

/**
 * Curated camera presets mapped directly from the Blender 5.1 scene (Y-up conversion: [x, z, -y]).
 */
export const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: 'aerial',
    label: '1. Aerial Overview',
    keyHint: '1',
    position: [244, 96, 162],
    target: [6, 12, -4],
    fov: 38,
  },
  {
    id: 'great-bath',
    label: '2. Great Bath',
    keyHint: '2',
    position: [-65, 32, 2],
    target: [-88, 13.5, -24],
    fov: 42,
    landmarkId: 'great-bath',
  },
  {
    id: 'first-street',
    label: '3. First Street',
    keyHint: '3',
    position: [31, 13.2, 30],
    target: [29.5, 11.4, -24],
    fov: 46,
    landmarkId: 'first-street',
  },
  {
    id: 'river-docks',
    label: '4. Indus Docks',
    keyHint: '4',
    position: [206, 14.5, 48],
    target: [82, 11, -5],
    fov: 40,
    landmarkId: 'river-docks',
  },
  {
    id: 'pillared-hall',
    label: '5. Citadel & Granary',
    keyHint: '5',
    position: [-40, 34, 62],
    target: [-102, 15, 6],
    fov: 42,
    landmarkId: 'pillared-hall',
  },
  {
    id: 'twin-kilns',
    label: '6. Twin Kilns',
    keyHint: '6',
    position: [52, 24, 92],
    target: [77, 11, 70],
    fov: 42,
    landmarkId: 'twin-kilns',
  },
];

/**
 * Grounded archaeological pins placed directly onto the 3D Blender architecture.
 */
export const LANDMARKS: LandmarkInfo[] = [
  {
    id: 'great-bath',
    title: 'The Great Bath',
    area: 'Western Citadel · Area SD (+12m)',
    position: [-84, 21.5, -24],
    cameraPos: [-65, 32, 2],
    cameraTarget: [-88, 13.5, -24],
    summary:
      'A watertight 12 × 7 meter sunken basin lined with finely fitted kiln-fired bricks and sealed with natural bitumen. Flanking staircases descend into the pool, ringed by a shaded colonnade, bathing cubicles, and a dedicated circular brick supply well.',
    source: 'Archaeological Note: Michael Jansen (1993), Mohenjo-daro waterworks & Area SD excavations.',
  },
  {
    id: 'granary',
    title: 'Great Granary / Warehouse',
    area: 'Western Citadel · West Plinth',
    position: [-121, 25.5, -22],
    cameraPos: [-92, 34, 8],
    cameraTarget: [-121, 17, -22],
    summary:
      'Built atop 27 massive baked-brick plinth blocks separated by crisp air-ventilation channels that kept stored grain dry above seasonal floods, supporting a grand timber-and-mudbrick hall with a northern loading ramp.',
    source: 'Archaeological Note: Mortimer Wheeler & Gregory Possehl, Citadel Area SD warehouse plinths.',
  },
  {
    id: 'pillared-hall',
    title: 'The Pillared Hall',
    area: 'Western Citadel · Area L',
    position: [-95, 22.0, 34],
    cameraPos: [-56, 28, 56],
    cameraTarget: [-95, 14.5, 34],
    summary:
      'A wide civic assembly terrace structured around twenty stout baked-brick piers arranged in four aisles, paved walkways, and a raised dais—likely used for councils, civic weighing, or ceremonial gatherings.',
    source: 'Archaeological Note: Ernest Mackay & Adam S. Green (2017), collective governance architecture.',
  },
  {
    id: 'first-street',
    title: 'First Street & Brick Drains',
    area: 'Lower Town · Area DK-G (+9m)',
    position: [30.5, 17.5, -2],
    cameraPos: [31, 13.2, 30],
    cameraTarget: [29.5, 11.4, -24],
    summary:
      'A broad 10-meter-wide North–South avenue intersecting Central Street at right angles. Covered baked-brick drainage channels with removable inspection slabs carried wastewater cleanly out of two-story courtyard houses.',
    source: 'Archaeological Note: Jansen (1993), Mohenjo-daro municipal drainage & orthogonal planning.',
  },
  {
    id: 'twin-kilns',
    title: 'Block 1 Twin Kilns',
    area: 'Lower Town · South-East Craft Wing',
    position: [77.5, 17.5, 70.5],
    cameraPos: [52, 24, 92],
    cameraTarget: [77, 11, 70],
    summary:
      'Domed updraft brick furnaces producing standardized 1:2:4 ratio kiln-fired bricks and wheel-thrown terracotta jars. Standardized brick proportions enabled rapid, earthquake- and flood-resilient masonry across the entire city.',
    source: 'Archaeological Note: DK-G South Block 1 craft yard & Harappan metrological standards.',
  },
  {
    id: 'bund-wall',
    title: '+10m Mud-Brick Bund Wall',
    area: 'Eastern Flood Defense & Ramp',
    position: [95, 17.0, -2],
    cameraPos: [148, 22, 34],
    cameraTarget: [94, 10, -2],
    summary:
      'Monumental battered mud-brick retaining walls reinforced with baked-brick buttress towers lifted the entire Lower Town 9–10 meters above the Indus River floodplain, guarding homes from annual monsoon surges.',
    source: 'Archaeological Note: Jansen (1993) & Green (2017), artificial urban platforms of Mohenjo-daro.',
  },
  {
    id: 'river-docks',
    title: 'Indus Riverbank & Docks',
    area: 'Eastern Supply Quarter',
    position: [138, 10.5, 2],
    cameraPos: [206, 14.5, 48],
    cameraTarget: [110, 7, -4],
    summary:
      'Timber jetties, traders’ cotton canopies, and high-prowed riverboats linked Mohenjo-daro to Harappa, Lothal, and over 1,000 Indus settlements—moving carnelian, timber, copper, cotton, and grain along the Indus.',
    source: 'Archaeological Note: Mohenjo-daro terracotta boat model & Indus steatite boat seal.',
  },
];
