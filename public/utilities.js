/**
 * Overdrive Spline Tool 2 - Utilities
 * General utility functions
 */

// ============================================
// UUID Generation
// ============================================
function generateUUID() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

// ============================================
// Math Utilities
// ============================================
function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function distance(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return Math.sqrt(dx * dx + dy * dy);
}

// Get snap increment based on zoom level
function getSnapScale(zoom) {
  const thresholds = [
    { zoom: 10, snap: 1 },
    { zoom: 5, snap: 5 },
    { zoom: 2, snap: 10 },
    { zoom: 1, snap: 20 },
    { zoom: 0.5, snap: 50 },
    { zoom: 0.2, snap: 100 },
    { zoom: 0.1, snap: 500 },
    { zoom: 0, snap: 1000 }
  ];
  
  for (const t of thresholds) {
    if (zoom >= t.zoom) return t.snap;
  }
  return 1000;
}

// Rotate a point around an origin
function rotatePoint(x, y, originX, originY, angleDeg) {
  const angleRad = angleDeg * Math.PI / 180;
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  const dx = x - originX;
  const dy = y - originY;
  return {
    x: originX + dx * cos - dy * sin,
    y: originY + dx * sin + dy * cos
  };
}

// Scale a point relative to an origin
function scalePoint(x, y, originX, originY, scaleX, scaleY) {
  const dx = x - originX;
  const dy = y - originY;
  return {
    x: originX + dx * scaleX,
    y: originY + dy * scaleY
  };
}

// ============================================
// Flip Utilities
// ============================================

/**
 * Flip an element's control points relative to its pivot
 * @param {Element} element - Element with points array (Line, Transition, Path)
 * @param {string} axis - 'x' or 'y'
 */
function flipElementControlPoints(element, axis) {
  if (!element.points || element.points.length === 0) return;
  
  // Control points are relative to pivot, so just negate the appropriate coordinate
  for (const point of element.points) {
    if (axis === 'x') {
      point.x = -point.x;
    } else {
      point.y = -point.y;
    }
  }
  
  // Update center pivot if in center mode
  if (element.updateCenterPivot) {
    element.updateCenterPivot();
  }
}

/**
 * Flip an element across its parent: flip control points AND position relative to parent
 * @param {Element} element - Element with points array (Line, Transition, Path)
 * @param {string} axis - 'x' or 'y'
 */
function flipElementAcrossParent(element, axis) {
  if (!element.points || element.points.length === 0) return;
  
  // First flip the control points
  flipElementControlPoints(element, axis);
  
  // Then flip the element's position relative to its parent (or world origin if no parent)
  if (axis === 'x') {
    element.pivot.x = -element.pivot.x;
  } else {
    element.pivot.y = -element.pivot.y;
  }
}

// ============================================
// SVG Utilities
// ============================================
function createSVGElement(tag, attrs = {}) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attrs)) {
    el.setAttribute(key, value);
  }
  return el;
}

// ============================================
// DOM Utilities
// ============================================
function createElement(tag, attrs = {}, children = []) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === 'className') {
      el.className = value;
    } else if (key === 'textContent') {
      el.textContent = value;
    } else if (key === 'style' && typeof value === 'object') {
      Object.assign(el.style, value);
    } else if (key.startsWith('on') && typeof value === 'function') {
      el.addEventListener(key.substring(2).toLowerCase(), value);
    } else {
      el.setAttribute(key, value);
    }
  }
  for (const child of children) {
    if (typeof child === 'string') {
      el.appendChild(document.createTextNode(child));
    } else if (child) {
      el.appendChild(child);
    }
  }
  return el;
}

// ============================================
// Notification Toast System
// ============================================
let notificationContainer = null;

function getNotificationContainer() {
  if (!notificationContainer) {
    notificationContainer = createElement('div', { className: 'notification-container' });
    document.body.appendChild(notificationContainer);
  }
  return notificationContainer;
}

/**
 * Show a notification toast in the top left corner
 * @param {string} message - The message to display
 * @param {string} type - 'success', 'error', or 'info'
 * @param {number} duration - Duration in ms (default 2500)
 */
function showNotification(message, type = 'success', duration = 2500) {
  const container = getNotificationContainer();
  
  const icons = {
    success: '✓',
    error: '✕',
    info: 'ℹ'
  };
  
  const toast = createElement('div', { className: `notification-toast ${type}` }, [
    createElement('span', { className: 'toast-icon', textContent: icons[type] || icons.info }),
    createElement('span', { className: 'toast-message', textContent: message })
  ]);
  
  container.appendChild(toast);
  
  // Remove after duration
  setTimeout(() => {
    toast.classList.add('toast-out');
    setTimeout(() => {
      toast.remove();
    }, 200);
  }, duration);
  
  return toast;
}
