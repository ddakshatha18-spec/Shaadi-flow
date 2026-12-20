import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { VenueFloorPlan2D } from './VenueFloorPlan2D';
import type { SeatingAssignment, Table, Venue3DProps, VenueZone } from '../../types';

interface Venue3DInternalProps extends Venue3DProps {
  compact?: boolean;
  highlightedTableId?: string | null;
  movedTableIds?: string[];
  hint?: string;
}

interface HoverLabel {
  text: string;
  x: number;
  y: number;
}

interface SeatPick {
  tableId: string;
  seatNumber: number;
  assignment?: SeatingAssignment;
}

function occupancyColor(count: number, capacity: number): THREE.Color {
  if (count > capacity) return new THREE.Color('#8f4aa8');
  if (count === capacity) return new THREE.Color('#b85650');
  if (count > 0) return new THREE.Color('#c99b58');
  return new THREE.Color('#769989');
}

function addBox(
  scene: THREE.Scene,
  geometry: THREE.BoxGeometry,
  material: THREE.Material,
  position: THREE.Vector3
) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.copy(position);
  scene.add(mesh);
  return mesh;
}

function addZone(scene: THREE.Scene, zone: VenueZone) {
  const palette: Record<VenueZone['type'], { color: string; opacity: number }> = {
    stage: { color: '#9b7348', opacity: 0.18 },
    dining: { color: '#729b87', opacity: 0.08 },
    vip: { color: '#c7a868', opacity: 0.16 },
    entry: { color: '#84a9b5', opacity: 0.24 },
    buffet: { color: '#b67e4e', opacity: 0.22 },
    ac_vent: { color: '#76b8d0', opacity: 0.2 },
    dancefloor: { color: '#a58cc3', opacity: 0.2 },
  };
  const { color, opacity } = palette[zone.type];
  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(zone.size.width, zone.size.depth),
    new THREE.MeshStandardMaterial({ color, transparent: true, opacity, roughness: 0.9, side: THREE.DoubleSide })
  );
  plane.rotation.x = -Math.PI / 2;
  plane.position.set(zone.position.x, 0.025, zone.position.z);
  scene.add(plane);

  if (zone.type === 'stage') {
    const stage = new THREE.Mesh(
      new THREE.BoxGeometry(zone.size.width, 1.2, zone.size.depth),
      new THREE.MeshStandardMaterial({ color: '#8a6444', roughness: 0.72 })
    );
    stage.position.set(zone.position.x, 0.6, zone.position.z);
    scene.add(stage);
    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(zone.size.width + 0.15, 0.08, zone.size.depth + 0.15),
      new THREE.MeshStandardMaterial({ color: '#d4b57a', metalness: 0.18, roughness: 0.5 })
    );
    trim.position.set(zone.position.x, 1.16, zone.position.z);
    scene.add(trim);
  }
}

function makeWheelchairSprite(): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  if (context) {
    context.beginPath();
    context.arc(64, 64, 58, 0, Math.PI * 2);
    context.fillStyle = '#f7fbff';
    context.fill();
    context.strokeStyle = '#327ba8';
    context.lineWidth = 8;
    context.stroke();
    context.font = 'bold 78px Arial, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = '#17658f';
    context.fillText(String.fromCodePoint(0x267f), 64, 65);
  }
  const texture = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }));
  sprite.scale.set(0.56, 0.56, 1);
  return sprite;
}

export function Venue3D({
  venue,
  assignments,
  selectedTableId,
  onTableSelect,
  compact = false,
  highlightedTableId = null,
  movedTableIds = [],
}: Venue3DInternalProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const [hover, setHover] = useState<HoverLabel | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const moved = useMemo(() => new Set(movedTableIds), [movedTableIds]);
  const byTable = useMemo(() => {
    const result = new Map<string, SeatingAssignment[]>();
    assignments.forEach((assignment) => {
      const list = result.get(assignment.tableId) ?? [];
      list.push(assignment);
      result.set(assignment.tableId, list);
    });
    return result;
  }, [assignments]);

  useEffect(() => {
    if (compact || webglUnavailable) return;
    const mount = mountRef.current;
    if (!mount) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    } catch {
      setWebglUnavailable(true);
      return;
    }
    const width = Math.max(1, mount.clientWidth);
    const height = Math.max(1, mount.clientHeight);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#e8e5df');
    scene.fog = new THREE.Fog('#e8e5df', venue.dimensions.depth * 0.8, venue.dimensions.depth * 2.6);
    const camera = new THREE.PerspectiveCamera(43, width / height, 0.1, 240);
    const viewDistance = Math.max(venue.dimensions.width, venue.dimensions.depth) * 0.9;
    const selectedTable = venue.tables.find((table) => table.id === selectedTableId);
    const initialTarget = new THREE.Vector3(selectedTable?.position.x ?? 0, 0, selectedTable?.position.z ?? 0);
    camera.position.set(initialTarget.x + viewDistance * 0.72, viewDistance * 0.76, initialTarget.z + viewDistance * 0.92);
    camera.lookAt(initialTarget);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    mount.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.target.copy(initialTarget);
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.minDistance = Math.min(venue.dimensions.width, venue.dimensions.depth) * 0.42;
    controls.maxDistance = Math.max(venue.dimensions.width, venue.dimensions.depth) * 2.3;
    controlsRef.current = controls;

    scene.add(new THREE.HemisphereLight('#fff8eb', '#8b9295', 2.0));
    const key = new THREE.DirectionalLight('#fff5df', 2.5);
    key.position.set(-18, venue.dimensions.height * 1.8, -20);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    scene.add(key);
    const fill = new THREE.DirectionalLight('#d7e4ef', 1.1);
    fill.position.set(14, venue.dimensions.height, 18);
    scene.add(fill);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(venue.dimensions.width, venue.dimensions.depth),
      new THREE.MeshStandardMaterial({ color: '#d7d0c4', roughness: 0.95 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);
    const wallMaterial = new THREE.MeshStandardMaterial({
      color: '#eee9df', roughness: 0.94, transparent: true, opacity: 0.34, depthWrite: false,
    });
    const wallHeight = venue.dimensions.height;
    const wallThickness = 0.22;
    addBox(scene, new THREE.BoxGeometry(venue.dimensions.width, wallHeight, wallThickness), wallMaterial,
      new THREE.Vector3(0, wallHeight / 2, -venue.dimensions.depth / 2));
    addBox(scene, new THREE.BoxGeometry(wallThickness, wallHeight, venue.dimensions.depth), wallMaterial,
      new THREE.Vector3(-venue.dimensions.width / 2, wallHeight / 2, 0));
    addBox(scene, new THREE.BoxGeometry(wallThickness, wallHeight, venue.dimensions.depth), wallMaterial,
      new THREE.Vector3(venue.dimensions.width / 2, wallHeight / 2, 0));

    venue.zones.forEach((zone) => addZone(scene, zone));

    const tableTargets: THREE.Object3D[] = [];
    const pickSeats: SeatPick[] = [];
    const wheelchairSprites: THREE.Sprite[] = [];
    const chairMatrices: THREE.Matrix4[] = [];
    const chairColors: THREE.Color[] = [];
    const chairBackMatrices: THREE.Matrix4[] = [];
    const movedRings: THREE.Mesh[] = [];
    const tmp = new THREE.Object3D();
    const seatGeometry = new THREE.BoxGeometry(0.48, 0.12, 0.46);
    const backGeometry = new THREE.BoxGeometry(0.48, 0.48, 0.1);
    const seatMaterial = new THREE.MeshStandardMaterial({ color: '#c9b696', roughness: 0.82 });
    const backMaterial = new THREE.MeshStandardMaterial({ color: '#a98b68', roughness: 0.84 });
    const tableLegMaterial = new THREE.MeshStandardMaterial({ color: '#765b42', roughness: 0.7 });

    venue.tables.forEach((table: Table) => {
      const tableAssignments = byTable.get(table.id) ?? [];
      const tableColor = occupancyColor(tableAssignments.length, table.capacity);
      if (table.id === selectedTableId && tableAssignments.length <= table.capacity) {
        tableColor.set('#496fc0');
      }
      if (table.warmArea) {
        const warm = new THREE.Mesh(
          new THREE.CircleGeometry(1.55, 40),
          new THREE.MeshBasicMaterial({ color: '#e8aa53', transparent: true, opacity: 0.105, depthWrite: false })
        );
        warm.rotation.x = -Math.PI / 2;
        warm.position.set(table.position.x, 0.045, table.position.z);
        scene.add(warm);
      }
      if (table.draughty) {
        const draught = new THREE.Mesh(
          new THREE.CircleGeometry(1.55, 40),
          new THREE.MeshBasicMaterial({ color: '#52a6c8', transparent: true, opacity: 0.17, depthWrite: false })
        );
        draught.rotation.x = -Math.PI / 2;
        draught.position.set(table.position.x, 0.05, table.position.z);
        scene.add(draught);
      }

      const top = new THREE.Mesh(
        new THREE.CylinderGeometry(0.9, 0.9, 0.08, 48),
        new THREE.MeshStandardMaterial({ color: tableColor, roughness: 0.65, metalness: 0.03 })
      );
      top.position.set(table.position.x, table.position.y + 0.71, table.position.z);
      top.castShadow = true;
      top.receiveShadow = true;
      top.userData.tableId = table.id;
      scene.add(top);
      tableTargets.push(top);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.67, 16), tableLegMaterial);
      leg.position.set(table.position.x, table.position.y + 0.36, table.position.z);
      scene.add(leg);

      if (table.id === selectedTableId || table.id === highlightedTableId || moved.has(table.id)) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(moved.has(table.id) ? 1.12 : 1.02, moved.has(table.id) ? 0.07 : 0.045, 10, 48),
          new THREE.MeshStandardMaterial({
            color: moved.has(table.id) ? '#dc7f4d' : table.id === highlightedTableId || table.id === selectedTableId ? '#496fc0' : '#d1ac64',
            emissive: moved.has(table.id) ? '#572418' : '#29200d',
          })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.set(table.position.x, 0.11, table.position.z);
        scene.add(ring);
        if (moved.has(table.id)) movedRings.push(ring);
      }

      const assignedBySeat = new Map(tableAssignments.map((a) => [a.seatNumber, a]));
      for (let seatIndex = 0; seatIndex < table.capacity; seatIndex++) {
        // Clockwise viewed from above: angle = (2 * PI * seatIndex) / capacity.
        const angle = (2 * Math.PI * seatIndex) / table.capacity;
        const seatNumber = seatIndex + 1;
        const assignment = assignedBySeat.get(seatNumber);
        const radius = 1.48;
        const seatX = table.position.x + Math.cos(angle) * radius;
        const seatZ = table.position.z + Math.sin(angle) * radius;
        if (assignment?.accessibility === 'wheelchair') {
          const sprite = makeWheelchairSprite();
          sprite.position.set(seatX, 0.85, seatZ);
          sprite.userData.seatPick = { tableId: table.id, seatNumber, assignment } satisfies SeatPick;
          scene.add(sprite);
          wheelchairSprites.push(sprite);
          continue;
        }
        const yaw = Math.atan2(-Math.cos(angle), -Math.sin(angle));
        tmp.position.set(seatX, table.position.y + 0.43, seatZ);
        tmp.rotation.set(0, yaw, 0);
        tmp.scale.set(1, 1, 1);
        tmp.updateMatrix();
        chairMatrices.push(tmp.matrix.clone());
        chairColors.push(assignment ? new THREE.Color('#876748') : new THREE.Color('#d0bea0'));
        pickSeats.push({ tableId: table.id, seatNumber, assignment });
        const back = tmp.clone();
        back.position.y = table.position.y + 0.69;
        back.position.x += Math.sin(yaw) * -0.25;
        back.position.z += Math.cos(yaw) * -0.25;
        back.updateMatrix();
        chairBackMatrices.push(back.matrix.clone());
      }
    });

    if (chairMatrices.length) {
      const chairs = new THREE.InstancedMesh(seatGeometry, seatMaterial, chairMatrices.length);
      const chairBacks = new THREE.InstancedMesh(backGeometry, backMaterial, chairBackMatrices.length);
      chairMatrices.forEach((matrix, index) => {
        chairs.setMatrixAt(index, matrix);
        chairs.setColorAt(index, chairColors[index]);
        chairBacks.setMatrixAt(index, chairBackMatrices[index]);
      });
      chairs.instanceMatrix.needsUpdate = true;
      chairBacks.instanceMatrix.needsUpdate = true;
      chairs.castShadow = true;
      chairBacks.castShadow = true;
      scene.add(chairs, chairBacks);
      chairs.userData.isSeatMesh = true;
      tableTargets.push(chairs);
    }

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const getIntersection = (event: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      return raycaster.intersectObjects([...tableTargets, ...wheelchairSprites], false)[0];
    };
    const onPointerMove = (event: PointerEvent) => {
      const hit = getIntersection(event);
      const rect = renderer.domElement.getBoundingClientRect();
      if (!hit) {
        setHover(null);
        renderer.domElement.style.cursor = 'grab';
        return;
      }
      renderer.domElement.style.cursor = 'pointer';
      const seatPick = hit.object.userData.seatPick as SeatPick | undefined;
      if (hit.object.userData.isSeatMesh && hit.instanceId !== undefined) {
        const pick = pickSeats[hit.instanceId];
        setHover({
          text: pick?.assignment?.guestName ?? (pick?.assignment ? `Guest ${pick.assignment.guestId}` : `${pick?.tableId} - Seat ${pick?.seatNumber}`),
          x: event.clientX - rect.left + 12,
          y: event.clientY - rect.top + 12,
        });
      } else if (seatPick) {
        setHover({
          text: seatPick.assignment?.guestName ?? `Guest ${seatPick.assignment?.guestId ?? ''}`,
          x: event.clientX - rect.left + 12,
          y: event.clientY - rect.top + 12,
        });
      } else {
        const id = hit.object.userData.tableId as string | undefined;
        const table = venue.tables.find((item) => item.id === id);
        const count = id ? byTable.get(id)?.length ?? 0 : 0;
        setHover({ text: table ? `${table.label} - ${count}/${table.capacity} seats` : '', x: event.clientX - rect.left + 12, y: event.clientY - rect.top + 12 });
      }
    };
    const onClick = (event: MouseEvent) => {
      const hit = getIntersection(event as PointerEvent);
      const id = hit?.object.userData.tableId as string | undefined;
      const seatPick = hit?.object.userData.seatPick as SeatPick | undefined;
      const selectedId = id ?? seatPick?.tableId;
      if (selectedId) onTableSelect(selectedId);
    };
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerleave', () => setHover(null));
    renderer.domElement.addEventListener('click', onClick);

    let frame = 0;
    const render = () => {
      const pulse = 1 + Math.sin(performance.now() / 320) * 0.08;
      movedRings.forEach((ring) => ring.scale.setScalar(pulse));
      controls.update();
      renderer.render(scene, camera);
      frame = window.requestAnimationFrame(render);
    };
    render();
    const resizeObserver = new ResizeObserver(() => {
      if (!mount.clientWidth || !mount.clientHeight) return;
      camera.aspect = mount.clientWidth / mount.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(mount.clientWidth, mount.clientHeight);
    });
    resizeObserver.observe(mount);

    return () => {
      window.cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('click', onClick);
      controls.dispose();
      controlsRef.current = null;
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.Sprite || object instanceof THREE.InstancedMesh) {
          object.geometry?.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => {
            const map = (material as THREE.Material & { map?: THREE.Texture }).map;
            map?.dispose();
            material.dispose();
          });
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [venue, assignments, byTable, selectedTableId, highlightedTableId, moved, onTableSelect, compact, webglUnavailable]);

  const setPreset = (preset: 'top' | 'stage' | 'entrance') => {
    const controls = controlsRef.current;
    if (!controls) return;
    const d = Math.max(venue.dimensions.width, venue.dimensions.depth) * (preset === 'top' ? 1.05 : 0.52);
    const focus = preset === 'stage' ? venue.zones.find((z) => z.type === 'stage') :
      preset === 'entrance' ? venue.zones.find((z) => z.type === 'entry') : undefined;
    const target = focus ? new THREE.Vector3(focus.position.x, 0, focus.position.z) : new THREE.Vector3(0, 0, 0);
    controls.target.copy(target);
    if (preset === 'top') {
      controls.object.up.set(0, 0, -1);
      controls.object.position.set(target.x, d, target.z);
    } else {
      controls.object.up.set(0, 1, 0);
      controls.object.position.set(target.x + d * 0.42, d * 0.7, target.z + d * 0.72);
    }
    controls.update();
  };

  if (compact || webglUnavailable) {
    return (
      <VenueFloorPlan2D
        venue={venue}
        assignments={assignments}
        selectedTableId={selectedTableId}
        onTableSelect={onTableSelect}
        compact={compact}
        highlightedTableId={highlightedTableId}
        movedTableIds={movedTableIds}
      />
    );
  }

  return (
    <div style={{ position: 'relative', width: '100%', height: compact ? 360 : 610, overflow: 'hidden', borderRadius: 14, background: '#e8e5df' }}>
      <div ref={mountRef} style={{ width: '100%', height: '100%' }} aria-label={`${venue.name} ${venue.hallName} 3D seating layout`} />
      {hover && (
        <div style={{ position: 'absolute', left: hover.x, top: hover.y, zIndex: 4, pointerEvents: 'none', padding: '6px 9px', borderRadius: 7, color: '#fff', background: 'rgba(33, 39, 43, .88)', fontSize: 12, whiteSpace: 'nowrap' }}>
          {hover.text}
        </div>
      )}
      <div style={{ position: 'absolute', top: 12, right: 12, display: 'flex', gap: 6, zIndex: 5 }}>
        {(['top', 'entrance', 'stage'] as const).map((preset) => (
          <button key={preset} type="button" onClick={() => setPreset(preset)} style={{ border: '1px solid rgba(70,65,55,.18)', borderRadius: 7, padding: '6px 9px', color: '#383630', background: 'rgba(255,255,255,.92)', fontSize: 11, textTransform: 'capitalize', cursor: 'pointer' }}>
            {preset}
          </button>
        ))}
      </div>
      <div style={{ position: 'absolute', left: 12, bottom: 10, padding: '5px 8px', borderRadius: 7, background: 'rgba(255,255,255,.88)', color: '#514b42', fontSize: 10 }}>
        {venue.name} - {venue.hallName} - {venue.dimensions.width} x {venue.dimensions.depth} m - height placeholder {venue.dimensions.height} m
      </div>
    </div>
  );
}
