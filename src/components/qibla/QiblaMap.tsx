import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from 'react';
import { View } from 'react-native';
import type NativeMapView from 'react-native-maps';
import { Icon } from '@/components/icons';
import { t } from '@/lib/i18n';
import { LeafletMap, type LeafletMapHandle } from '@/components/map/LeafletMap';
import {
  Circle,
  MapView,
  Marker,
  NATIVE_MAPS_AVAILABLE,
  Polygon,
  Polyline,
} from '@/components/map/nativeMaps';
import { AppText, Divider, IconButton } from '@/components/ui';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';
import { buildLeafletHtml } from '@/lib/leafletHtml';
import { NORTH_MESSAGE, ROTATE_MAP_OPTIONS, ROTATE_SCRIPT, rotateStyles } from '@/lib/leafletRotate';
import { facingConePoints, greatCirclePoints, KAABA } from '@/lib/geo';

export type QiblaMapProps = {
  lat: number;
  lon: number;
  heading?: number | null;
  accuracyM?: number | null;
  distanceToKaabaKm?: number;
};

function leafletZoom(distanceToKaabaKm: number, accuracyM: number | null): number {
  const span = spanKm(distanceToKaabaKm, accuracyM);
  if (span <= 0.3) return 17;
  if (span <= 0.8) return 16;
  if (span <= 2) return 14;
  return 13;
}

function coneLengthKm(distanceToKaabaKm: number): number {
  return Math.max(0.05, Math.min(0.6, distanceToKaabaKm * 0.6));
}

const MAX_SPAN_KM = 5.5;
const CONE_STEP_DEGREES = 2;
const KAABA_MARKER_SIZE = 20;
const KAABA_MARKER_RADIUS = 5;
const KAABA_MARKER_BORDER = 3;
const QIBLA_LINE_WIDTH = 3;
const CAMERA_ANIMATION_MS = 250;
const ROTATE_STEP_DEGREES = 15;
const MIRRORED = { transform: [{ scaleX: -1 }] };
const COMPASS_NEEDLE_DEGREES = 45;

type MapControls = {
  zoomBy: (steps: 1 | -1) => void;
  rotateBy: (degrees: number) => void;
  recenter: () => void;
};

type MapLayerProps = QiblaMapProps & {
  controlsRef: RefObject<MapControls | null>;
  onNorthAngle: (degrees: number) => void;
};

function spanKm(distanceToKaabaKm: number, accuracyM: number | null): number {
  const fromAccuracy = ((accuracyM ?? 0) * 4) / 1000;
  const fromDistance = Math.min(MAX_SPAN_KM, distanceToKaabaKm * 4);
  return Math.max(0.2, Math.min(MAX_SPAN_KM, Math.max(fromAccuracy, fromDistance)));
}

export function QiblaMap({
  lat,
  lon,
  heading,
  accuracyM = null,
  distanceToKaabaKm = 1000,
}: QiblaMapProps) {
  const theme = useTheme();
  const controlsRef = useRef<MapControls | null>(null);
  const [northAngle, setNorthAngle] = useState(0);
  const controlStyle = { backgroundColor: 'transparent', borderWidth: 0 };

  return (
    <View style={{ flex: 1, gap: spacing.sm }}>
      <View
        style={{
          flex: 1,
          borderRadius: radius.xl,
          overflow: 'hidden',
          borderWidth: 1,
          borderColor: theme.colors.border,
        }}>
        {NATIVE_MAPS_AVAILABLE ? (
          <NativeQiblaMap
            controlsRef={controlsRef}
            onNorthAngle={setNorthAngle}
            lat={lat}
            lon={lon}
            heading={heading}
            accuracyM={accuracyM}
            distanceToKaabaKm={distanceToKaabaKm}
          />
        ) : (
          <OsmQiblaMap
            controlsRef={controlsRef}
            onNorthAngle={setNorthAngle}
            lat={lat}
            lon={lon}
            heading={heading}
            accuracyM={accuracyM}
            distanceToKaabaKm={distanceToKaabaKm}
          />
        )}

        <View
          style={{
            position: 'absolute',
            top: spacing.md,
            right: spacing.md,
            borderRadius: radius.lg,
            borderWidth: 1,
            borderColor: theme.colors.border,
            backgroundColor: theme.colors.surface,
          }}>
          <IconButton
            name="plus-circle"
            accessibilityLabel={t('qibla.zoomIn')}
            onPress={() => controlsRef.current?.zoomBy(1)}
            style={controlStyle}
          />
          <IconButton
            name="minus-circle"
            accessibilityLabel={t('qibla.zoomOut')}
            onPress={() => controlsRef.current?.zoomBy(-1)}
            style={controlStyle}
          />
          <Divider inset={spacing.sm} />
          <IconButton
            name="arrow-clockwise"
            accessibilityLabel={t('qibla.rotateLeft')}
            onPress={() => controlsRef.current?.rotateBy(-ROTATE_STEP_DEGREES)}
            style={controlStyle}
            iconStyle={MIRRORED}
          />
          <IconButton
            name="arrow-clockwise"
            accessibilityLabel={t('qibla.rotateRight')}
            onPress={() => controlsRef.current?.rotateBy(ROTATE_STEP_DEGREES)}
            style={controlStyle}
          />
          <Divider inset={spacing.sm} />
          <IconButton
            name="compass"
            accessibilityLabel={t('qibla.recenterMap')}
            onPress={() => controlsRef.current?.recenter()}
            style={controlStyle}
            iconStyle={{ transform: [{ rotate: `${northAngle - COMPASS_NEEDLE_DEGREES}deg` }] }}
          />
        </View>
      </View>

      <View
        style={{
          backgroundColor: theme.colors.surface,
          borderRadius: radius.md,
          paddingVertical: spacing.sm,
          paddingHorizontal: spacing.md,
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.sm,
          borderWidth: 1,
          borderColor: theme.colors.border,
        }}>
        <Icon name="info" size={18} color={theme.colors.primary} />
        <AppText size="sm" tone="textSecondary" style={{ flex: 1 }}>
          {heading == null
            ? t('qibla.theGreenLinePoints')
            : t('qibla.theGreenLinePoints2')}
        </AppText>
      </View>
    </View>
  );
}

function NativeQiblaMap({
  controlsRef,
  onNorthAngle,
  lat,
  lon,
  heading,
  accuracyM = null,
  distanceToKaabaKm = 1000,
}: MapLayerProps) {
  const theme = useTheme();
  const mapRef = useRef<NativeMapView>(null);
  const homeAltitude = useRef<number | null>(null);
  const rotateTarget = useRef<{ heading: number; until: number } | null>(null);
  const cone =
    heading != null
      ? facingConePoints(lat, lon, heading, coneLengthKm(distanceToKaabaKm))
      : null;
  const delta = spanKm(distanceToKaabaKm, accuracyM) / 111;

  useImperativeHandle(
    controlsRef,
    () => ({
      zoomBy: (steps) => {
        const map = mapRef.current;
        if (!map) return;
        map
          .getCamera()
          .then((camera) => {
            if (!camera.altitude) return;
            map.animateCamera(
              { altitude: camera.altitude * (steps > 0 ? 0.5 : 2) },
              { duration: CAMERA_ANIMATION_MS },
            );
          })
          .catch(() => {});
      },
      rotateBy: (degrees) => {
        const map = mapRef.current;
        if (!map) return;
        map
          .getCamera()
          .then((camera) => {
            const now = Date.now();
            const pending = rotateTarget.current;
            const from = pending && pending.until > now ? pending.heading : camera.heading;
            const heading = from - degrees;
            rotateTarget.current = { heading, until: now + CAMERA_ANIMATION_MS };
            map.animateCamera({ heading }, { duration: CAMERA_ANIMATION_MS });
            onNorthAngle(-heading);
          })
          .catch(() => {});
      },
      recenter: () => {
        rotateTarget.current = null;
        onNorthAngle(0);
        mapRef.current?.animateCamera(
          {
            center: { latitude: lat, longitude: lon },
            heading: 0,
            pitch: 0,
            ...(homeAltitude.current ? { altitude: homeAltitude.current } : {}),
          },
          { duration: CAMERA_ANIMATION_MS },
        );
      },
    }),
    [lat, lon, onNorthAngle],
  );

  return (
    <MapView
      ref={mapRef}
      style={{ flex: 1 }}
      initialRegion={{
        latitude: lat,
        longitude: lon,
        latitudeDelta: delta,
        longitudeDelta: delta,
      }}
      onMapReady={() => {
        mapRef.current
          ?.getCamera()
          .then((camera) => {
            homeAltitude.current = camera.altitude ?? null;
          })
          .catch(() => {});
      }}
      onRegionChangeComplete={() => {
        const pending = rotateTarget.current;
        if (pending && pending.until > Date.now()) return;
        mapRef.current
          ?.getCamera()
          .then((camera) => onNorthAngle(-camera.heading))
          .catch(() => {});
      }}
      mapType="mutedStandard"
      showsPointsOfInterests={false}
      showsBuildings={false}
      userInterfaceStyle={theme.scheme}
      tintColor={theme.colors.mapFacing}
      showsUserLocation
      zoomEnabled
      scrollEnabled
      rotateEnabled
      pitchEnabled={false}
      showsCompass={false}>
      {accuracyM != null && accuracyM > 0 && (
        <Circle
          center={{ latitude: lat, longitude: lon }}
          radius={accuracyM}
          fillColor={theme.colors.mapFacingFill}
          strokeColor={theme.colors.mapFacing}
          strokeWidth={1}
        />
      )}
      <Polyline
        coordinates={[
          { latitude: lat, longitude: lon },
          { latitude: KAABA.lat, longitude: KAABA.lon },
        ]}
        geodesic
        strokeColor={theme.colors.primary}
        strokeWidth={QIBLA_LINE_WIDTH}
      />
      {cone && (
        <Polygon
          coordinates={cone.map((point) => ({ latitude: point.lat, longitude: point.lon }))}
          fillColor={theme.colors.mapFacingFill}
          strokeColor={theme.colors.mapFacing}
          strokeWidth={1}
        />
      )}
      <Marker
        coordinate={{ latitude: KAABA.lat, longitude: KAABA.lon }}
        anchor={{ x: 0.5, y: 0.5 }}
        tracksViewChanges={false}
        accessibilityLabel={t('qibla.kaabaMakkah')}>
        <View
          style={{
            width: KAABA_MARKER_SIZE,
            height: KAABA_MARKER_SIZE,
            borderRadius: KAABA_MARKER_RADIUS,
            borderWidth: KAABA_MARKER_BORDER,
            borderColor: theme.colors.accent,
            backgroundColor: theme.colors.textPrimary,
          }}
        />
      </Marker>
    </MapView>
  );
}

function OsmQiblaMap({
  controlsRef,
  onNorthAngle,
  lat,
  lon,
  heading,
  accuracyM = null,
  distanceToKaabaKm = 1000,
}: MapLayerProps) {
  const theme = useTheme();
  const mapRef = useRef<LeafletMapHandle>(null);
  const [initial] = useState(() => ({
    lat,
    lon,
    zoom: leafletZoom(distanceToKaabaKm, accuracyM),
  }));

  const html = useMemo(
    () =>
      buildLeafletHtml({
        background: theme.colors.surfaceSunken,
        scheme: theme.scheme,
        attribution: { background: theme.colors.surface, text: theme.colors.textMuted },
        styles: `${rotateStyles({ background: theme.colors.surface, text: theme.colors.textMuted })}
  .kaaba-icon {
    box-sizing: border-box; width: ${KAABA_MARKER_SIZE}px; height: ${KAABA_MARKER_SIZE}px;
    border-radius: ${KAABA_MARKER_RADIUS}px; background: ${theme.colors.textPrimary};
    border: ${KAABA_MARKER_BORDER}px solid ${theme.colors.accent};
  }
  .user-dot {
    width: 16px; height: 16px; border-radius: 50%;
    background: ${theme.colors.mapFacing}; border: 3px solid ${theme.colors.mapPinRing};
    box-shadow: 0 1px 4px rgba(0,0,0,0.4);
  }`,
        script: `${ROTATE_SCRIPT}
  sizeRotatingMap();
  var map = createMap(${initial.lat}, ${initial.lon}, ${initial.zoom}, ${ROTATE_MAP_OPTIONS});

  var accuracyCircle = L.circle([${initial.lat}, ${initial.lon}], {
    radius: 0,
    color: '${theme.colors.mapFacing}',
    weight: 1,
    fillColor: '${theme.colors.mapFacing}',
    fillOpacity: 0.15
  }).addTo(map);

  var userCone = L.polygon([], {
    color: '${theme.colors.mapFacing}',
    weight: 1,
    fillColor: '${theme.colors.mapFacing}',
    fillOpacity: 0.25
  }).addTo(map);
  window.setCone = function (pts) { userCone.setLatLngs(pts); };

  var qiblaLine = L.polyline([], {
    color: '${theme.colors.primary}',
    weight: ${QIBLA_LINE_WIDTH}
  }).addTo(map);

  var userMarker = L.marker([${initial.lat}, ${initial.lon}], {
    icon: L.divIcon({ className: '', html: '<div class="user-dot"></div>', iconSize: [16, 16], iconAnchor: [8, 8] }),
    interactive: false,
    keyboard: false
  }).addTo(map);

  window.setUser = function (lat, lon, accuracy, path) {
    userMarker.setLatLng([lat, lon]);
    accuracyCircle.setLatLng([lat, lon]);
    accuracyCircle.setRadius(accuracy > 0 ? accuracy : 0);
    qiblaLine.setLatLngs(path);
  };

  L.marker([${KAABA.lat}, ${KAABA.lon}], {
    icon: L.divIcon({
      className: '',
      html: '<div class="kaaba-icon upright"></div>',
      iconSize: [${KAABA_MARKER_SIZE}, ${KAABA_MARKER_SIZE}],
      iconAnchor: [${KAABA_MARKER_SIZE / 2}, ${KAABA_MARKER_SIZE / 2}]
    }),
    interactive: false,
    keyboard: false
  }).addTo(map);

  enableRotation(map, {
    zoom: ${initial.zoom},
    getLatLng: function () { return userMarker.getLatLng(); }
  });`,
      }),
    [
      initial,
      theme.scheme,
      theme.colors.accent,
      theme.colors.textMuted,
      theme.colors.mapFacing,
      theme.colors.mapPinRing,
      theme.colors.primary,
      theme.colors.surface,
      theme.colors.surfaceSunken,
      theme.colors.textPrimary,
    ],
  );

  const coneHeading = heading == null ? null : Math.round(heading / CONE_STEP_DEGREES) * CONE_STEP_DEGREES;

  const pushUser = useCallback(() => {
    const path = greatCirclePoints(lat, lon, KAABA.lat, KAABA.lon).map((point) => [
      point.lat,
      point.lon,
    ]);
    mapRef.current?.run(
      `window.setUser && window.setUser(${lat}, ${lon}, ${accuracyM ?? 0}, ${JSON.stringify(path)});`,
    );
  }, [lat, lon, accuracyM]);

  const pushCone = useCallback(() => {
    if (coneHeading == null) return;
    const cone = facingConePoints(lat, lon, coneHeading, coneLengthKm(distanceToKaabaKm)).map(
      (point) => [point.lat, point.lon],
    );
    mapRef.current?.run(`window.setCone && window.setCone(${JSON.stringify(cone)});`);
  }, [lat, lon, coneHeading, distanceToKaabaKm]);

  useImperativeHandle(
    controlsRef,
    () => ({
      zoomBy: (steps) => mapRef.current?.run(`window.zoomMapBy && window.zoomMapBy(${steps});`),
      rotateBy: (degrees) =>
        mapRef.current?.run(`window.rotateMapBy && window.rotateMapBy(${degrees});`),
      recenter: () => mapRef.current?.run('window.recenterMap && window.recenterMap();'),
    }),
    [],
  );

  useEffect(() => {
    pushUser();
  }, [pushUser]);

  useEffect(() => {
    pushCone();
  }, [pushCone]);

  return (
    <LeafletMap
      ref={mapRef}
      html={html}
      onReady={() => {
        pushUser();
        pushCone();
      }}
      onMessage={(message) => {
        if (message.startsWith(NORTH_MESSAGE)) onNorthAngle(Number(message.slice(NORTH_MESSAGE.length)));
      }}
      fallbackMessage={t('qibla.theSystemClosedThe2')}
    />
  );
}
