export const NORTH_MESSAGE = 'north:';

export const ROTATE_MAP_OPTIONS = `{
    attributionControl: false,
    dragging: false,
    touchZoom: false,
    doubleClickZoom: false,
    scrollWheelZoom: false,
    boxZoom: false,
    keyboard: false,
    zoomSnap: 0,
    minZoom: 2
  }`;

export function rotateStyles(credit: { background: string; text: string }): string {
  return `
  html, body { overflow: hidden; touch-action: none; overscroll-behavior: none; }
  #map { position: absolute; touch-action: none; transform-origin: 50% 50%; }
  .upright { transform: rotate(calc(var(--map-rotation, 0deg) * -1)); }
  #map-credit {
    position: fixed; top: 0; left: 0; z-index: 1000; pointer-events: none;
    background: ${credit.background}; color: ${credit.text};
    font: 400 10px -apple-system, system-ui, sans-serif;
    padding: 1px 6px; border-radius: 0 0 6px 0;
  }`;
}

export const ROTATE_SCRIPT = `
  function sizeRotatingMap() {
    var el = document.getElementById('map');
    var w = window.innerWidth;
    var h = window.innerHeight;
    var side = Math.ceil(Math.sqrt(w * w + h * h));
    el.style.width = side + 'px';
    el.style.height = side + 'px';
    el.style.left = Math.round((w - side) / 2) + 'px';
    el.style.top = Math.round((h - side) / 2) + 'px';
  }

  function enableRotation(map, home) {
    var el = map.getContainer();
    var rotation = 0;
    var posted = 0;
    var gesture = null;
    var ROTATE_AFTER_DEGREES = 8;

    var credit = document.createElement('div');
    credit.id = 'map-credit';
    credit.textContent = '\\u00a9 OpenStreetMap';
    document.body.appendChild(credit);

    function shortTurn(degrees) {
      return ((((degrees + 180) % 360) + 360) % 360) - 180;
    }

    function applyRotation(animated) {
      el.style.transition = animated ? 'transform 250ms ease' : 'none';
      el.style.transform = 'rotate(' + rotation + 'deg)';
      document.documentElement.style.setProperty('--map-rotation', rotation + 'deg');
      var north = Math.round(rotation);
      if (north !== posted && window.ReactNativeWebView) {
        posted = north;
        window.ReactNativeWebView.postMessage('${NORTH_MESSAGE}' + north);
      }
    }

    function toContainer(sx, sy, degrees) {
      var r = (degrees * Math.PI) / 180;
      return L.point(sx * Math.cos(r) + sy * Math.sin(r), -sx * Math.sin(r) + sy * Math.cos(r));
    }

    function latLngAt(sx, sy) {
      var offset = toContainer(sx, sy, rotation);
      return map.containerPointToLatLng(map.getSize().divideBy(2).add(offset));
    }

    function centerFor(anchor, sx, sy, zoom, degrees) {
      var offset = toContainer(sx, sy, degrees);
      return map.unproject(map.project(anchor, zoom).subtract(offset), zoom);
    }

    function read(touches) {
      var cx = 0;
      var cy = 0;
      for (var i = 0; i < touches.length; i += 1) {
        cx += touches[i].clientX;
        cy += touches[i].clientY;
      }
      var state = {
        count: touches.length,
        x: cx / touches.length - window.innerWidth / 2,
        y: cy / touches.length - window.innerHeight / 2,
        distance: 0,
        angle: 0
      };
      if (touches.length >= 2) {
        var dx = touches[1].clientX - touches[0].clientX;
        var dy = touches[1].clientY - touches[0].clientY;
        state.distance = Math.sqrt(dx * dx + dy * dy);
        state.angle = (Math.atan2(dy, dx) * 180) / Math.PI;
      }
      return state;
    }

    function begin(touches) {
      var now = read(touches);
      var previous = gesture;
      gesture = {
        anchor: latLngAt(now.x, now.y),
        zoom: map.getZoom(),
        rotation: rotation,
        distance: now.distance,
        angle: now.angle,
        rotating: previous ? previous.rotating && now.count >= 2 : false,
        zoomed: previous ? previous.zoomed : false
      };
      if (!previous) {
        map._stop();
        el.style.transition = 'none';
        map._moveStart(false, false);
      }
    }

    function finish() {
      var zoomed = gesture && gesture.zoomed;
      gesture = null;
      if (zoomed) {
        map._resetView(map.getCenter(), map.getZoom(), true);
      } else {
        map._moveEnd(false);
      }
    }

    function onStart(event) {
      event.preventDefault();
      begin(event.touches);
    }

    function onMove(event) {
      event.preventDefault();
      if (!gesture) return;
      var now = read(event.touches);
      var zoom = gesture.zoom;
      var pinch = now.count >= 2 && gesture.distance > 0;
      if (pinch) {
        zoom = Math.max(
          map.getMinZoom(),
          Math.min(map.getMaxZoom(), map.getScaleZoom(now.distance / gesture.distance, gesture.zoom))
        );
        var turned = shortTurn(now.angle - gesture.angle);
        if (!gesture.rotating && Math.abs(turned) > ROTATE_AFTER_DEGREES) {
          gesture.rotating = true;
          gesture.angle = now.angle;
          turned = 0;
        }
        if (gesture.rotating) {
          rotation = gesture.rotation + turned;
          applyRotation(false);
        }
        gesture.zoomed = true;
      }
      var center = centerFor(gesture.anchor, now.x, now.y, zoom, rotation);
      if (pinch) {
        map._move(center, zoom, { pinch: true, round: false });
        return;
      }
      var shift = map.project(center, zoom).subtract(map.project(map.getCenter(), zoom)).round();
      if (!shift.x && !shift.y) return;
      map._rawPanBy(shift);
      map.fire('move');
    }

    function onEnd(event) {
      event.preventDefault();
      if (!gesture) return;
      if (event.touches.length === 0) {
        finish();
      } else {
        begin(event.touches);
      }
    }

    var surface = document.body;
    surface.addEventListener('touchstart', onStart, { passive: false });
    surface.addEventListener('touchmove', onMove, { passive: false });
    surface.addEventListener('touchend', onEnd, { passive: false });
    surface.addEventListener('touchcancel', onEnd, { passive: false });
    window.addEventListener('resize', function () {
      sizeRotatingMap();
      map.invalidateSize(false);
    });

    window.zoomMapBy = function (steps) {
      if (gesture) return;
      map.setZoom(Math.round(map.getZoom()) + steps);
    };

    window.rotateMapBy = function (degrees) {
      if (gesture) return;
      rotation += degrees;
      applyRotation(true);
    };

    window.recenterMap = function () {
      if (gesture) return;
      rotation = shortTurn(rotation);
      applyRotation(false);
      el.getBoundingClientRect();
      rotation = 0;
      applyRotation(true);
      map.setView(home.getLatLng(), home.zoom, { animate: true });
    };

    window.mapRotation = function () {
      return rotation;
    };

    applyRotation(false);
  }
`;
