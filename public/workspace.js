/**
 * Overdrive Spline Tool 2 - Workspace
 * State management, element classes, and scene
 */

// ============================================
// Element Classes
// ============================================
class Node {
  constructor(x = 0, y = 0) {
    this.id = generateUUID();
    this.x = x;
    this.y = y;
    this.rotation = 0; // Rotation in degrees (for templates)
    this.scale = { x: 1, y: 1 }; // Scale factors (for templates)
  }
  
  clone() {
    const node = new Node(this.x, this.y);
    node.rotation = this.rotation;
    node.scale = { x: this.scale.x, y: this.scale.y };
    return node;
  }
}

class Element {
  constructor(type, name = null) {
    this.id = generateUUID();
    this.type = type;
    this.name = name || `${type} ${Element.counter++}`;
    this.pivot = new Node(0, 0);
    this.children = [];
    this.parent = null;
    this.visible = true;
    this.locked = false;
    this.expanded = true; // For hierarchy view
  }
  
  // Check if element is effectively visible (considering parent visibility)
  isVisible() {
    if (!this.visible) return false;
    if (this.parent) return this.parent.isVisible();
    return true;
  }
  
  // Check if element is effectively locked (considering parent locked state)
  isLocked() {
    if (this.locked) return true;
    if (this.parent) return this.parent.isLocked();
    return false;
  }
  
  // Set visibility and optionally propagate to children
  setVisibility(visible, recursive = false) {
    this.visible = visible;
    if (recursive) {
      for (const child of this.children) {
        child.setVisibility(visible, true);
      }
    }
  }
  
  static counter = 1;
  
  // Check if element supports rotation/scale (has children)
  supportsTransform() {
    return this.children.length > 0;
  }
  
  // Get world position (considering parent transforms)
  getWorldPosition() {
    if (this.parent) {
      const parentPos = this.parent.getWorldPosition();
      return {
        x: parentPos.x + this.pivot.x,
        y: parentPos.y + this.pivot.y
      };
    }
    return { x: this.pivot.x, y: this.pivot.y };
  }
  
  // Set local position
  setPosition(x, y) {
    this.pivot.x = x;
    this.pivot.y = y;
  }
  
  // Add child element
  addChild(element) {
    if (element.parent) {
      element.parent.removeChild(element);
    }
    element.parent = this;
    this.children.push(element);
  }
  
  // Remove child element
  removeChild(element) {
    const index = this.children.indexOf(element);
    if (index > -1) {
      this.children.splice(index, 1);
      element.parent = null;
    }
  }
  
  // Check if this element is a descendant of another
  isDescendantOf(element) {
    let current = this.parent;
    while (current) {
      if (current === element) return true;
      current = current.parent;
    }
    return false;
  }
  
  // Get all descendants
  getDescendants() {
    const result = [];
    const collect = (children) => {
      for (const child of children) {
        result.push(child);
        collect(child.children);
      }
    };
    collect(this.children);
    return result;
  }
}

class EmptyElement extends Element {
  constructor(name = null) {
    super('Empty', name);
  }
}

// ============================================
// Line Element - Spline paths
// ============================================
class LineElement extends Element {
  constructor(lineType = 'linear', name = null) {
    super('Line', name);
    this.lineType = lineType; // 'linear', 'bezier', 'quadratic', 'dot'
    this.thickness = 1; // mm
    this.color = lineType === 'dot' ? '#00ffff' : '#000000'; // cyan for dot, black otherwise
    this.pivotMode = 'center'; // 'start', 'center', 'end'
    
    // Dot line specific properties
    this.dashLength = 1; // mm (default 1mm dash)
    this.spaceLength = 8; // mm (default 8mm space)
    
    // Control points (relative to pivot)
    this.points = this.createDefaultPoints(lineType);
  }
  
  // Get the index of the pivot point based on pivotMode
  getPivotPointIndex() {
    switch (this.pivotMode) {
      case 'start': return 0;
      case 'end': return this.points.length - 1;
      case 'center': return -1; // Center has no specific point index
      default: return 0;
    }
  }
  
  // Set pivot mode and update positions to maintain world geometry
  // 1. Track world coords of all control points
  // 2. Set object position based on mode
  // 3. Restore control points to their original world positions
  setPivotMode(newMode) {
    if (this.pivotMode === newMode) return;
    if (this.points.length < 2) {
      this.pivotMode = newMode;
      return;
    }
    
    // Step 1: Track world coordinates of all control points
    const worldPoints = this.getWorldPoints();
    const worldCoords = worldPoints.map(pt => ({ x: pt.x, y: pt.y }));
    
    // Step 2: Calculate new pivot world position based on mode
    let newPivotWorldX, newPivotWorldY;
    switch (newMode) {
      case 'start':
        newPivotWorldX = worldCoords[0].x;
        newPivotWorldY = worldCoords[0].y;
        break;
      case 'end':
        newPivotWorldX = worldCoords[worldCoords.length - 1].x;
        newPivotWorldY = worldCoords[worldCoords.length - 1].y;
        break;
      case 'center':
      default:
        newPivotWorldX = (worldCoords[0].x + worldCoords[worldCoords.length - 1].x) / 2;
        newPivotWorldY = (worldCoords[0].y + worldCoords[worldCoords.length - 1].y) / 2;
        break;
    }
    
    // Set the new pivot position (convert to local if parented)
    if (this.parent) {
      const parentPos = this.parent.getWorldPosition();
      this.pivot.x = newPivotWorldX - parentPos.x;
      this.pivot.y = newPivotWorldY - parentPos.y;
    } else {
      this.pivot.x = newPivotWorldX;
      this.pivot.y = newPivotWorldY;
    }
    
    // Step 3: Restore control points to their original world positions
    // Points are relative to pivot, so: point.local = point.world - pivot.world
    for (let i = 0; i < this.points.length; i++) {
      this.points[i].x = worldCoords[i].x - newPivotWorldX;
      this.points[i].y = worldCoords[i].y - newPivotWorldY;
    }
    
    this.pivotMode = newMode;
  }
  
  // Update center pivot position to be between start and end
  updateCenterPivot() {
    if (this.pivotMode !== 'center' || this.points.length < 2) return;
    
    // Step 1: Track world coordinates of all control points
    const worldPoints = this.getWorldPoints();
    const worldCoords = worldPoints.map(pt => ({ x: pt.x, y: pt.y }));
    
    // Step 2: Calculate center world position
    const newPivotWorldX = (worldCoords[0].x + worldCoords[worldCoords.length - 1].x) / 2;
    const newPivotWorldY = (worldCoords[0].y + worldCoords[worldCoords.length - 1].y) / 2;
    
    // Set the new pivot position (convert to local if parented)
    if (this.parent) {
      const parentPos = this.parent.getWorldPosition();
      this.pivot.x = newPivotWorldX - parentPos.x;
      this.pivot.y = newPivotWorldY - parentPos.y;
    } else {
      this.pivot.x = newPivotWorldX;
      this.pivot.y = newPivotWorldY;
    }
    
    // Step 3: Restore control points to their original world positions
    for (let i = 0; i < this.points.length; i++) {
      this.points[i].x = worldCoords[i].x - newPivotWorldX;
      this.points[i].y = worldCoords[i].y - newPivotWorldY;
    }
  }
  
  createDefaultPoints(lineType) {
    // Points centered around (0,0) for center pivot mode
    switch (lineType) {
      case 'bezier':
        return [
          new Node(-50, 0),
          new Node(-25, 25),
          new Node(25, 25),
          new Node(50, 0)
        ];
      case 'quadratic':
        return [
          new Node(-50, 0),
          new Node(0, 50),
          new Node(50, 0)
        ];
      case 'dot': // dot is linear with 2 points
      default: // linear
        return [
          new Node(-50, 0),
          new Node(50, 0)
        ];
    }
  }
  
  // Get SVG path data
  getPathData() {
    if (this.points.length < 2) return '';
    
    const worldPos = this.getWorldPosition();
    const p = this.points.map(pt => ({
      x: worldPos.x + pt.x,
      y: worldPos.y + pt.y
    }));
    
    if (this.lineType === 'linear' && p.length >= 2) {
      return `M ${p[0].x} ${p[0].y} L ${p[1].x} ${p[1].y}`;
    } else if (this.lineType === 'dot' && p.length >= 2) {
      // Dot line uses same path data as linear
      return `M ${p[0].x} ${p[0].y} L ${p[1].x} ${p[1].y}`;
    } else if (this.lineType === 'bezier' && p.length >= 4) {
      return `M ${p[0].x} ${p[0].y} C ${p[1].x} ${p[1].y}, ${p[2].x} ${p[2].y}, ${p[3].x} ${p[3].y}`;
    } else if (this.lineType === 'quadratic' && p.length >= 3) {
      return `M ${p[0].x} ${p[0].y} Q ${p[1].x} ${p[1].y}, ${p[2].x} ${p[2].y}`;
    }
    return '';
  }
  
  // Get world positions of all control points
  getWorldPoints() {
    const worldPos = this.getWorldPosition();
    return this.points.map(pt => ({
      x: worldPos.x + pt.x,
      y: worldPos.y + pt.y,
      node: pt
    }));
  }
  
  // Get arc length of curve
  getArcLength(samples = 100) {
    let length = 0;
    let prevPoint = this.getPointOnCurve(0);
    
    for (let i = 1; i <= samples; i++) {
      const t = i / samples;
      const point = this.getPointOnCurve(t);
      length += distance(prevPoint.x, prevPoint.y, point.x, point.y);
      prevPoint = point;
    }
    
    return length;
  }
  
  // Get point on curve at parameter t (0 to 1), in local coordinates
  getPointOnCurve(t) {
    const p = this.points;
    
    if (this.lineType === 'linear' && p.length >= 2) {
      return {
        x: p[0].x + t * (p[1].x - p[0].x),
        y: p[0].y + t * (p[1].y - p[0].y)
      };
    } else if (this.lineType === 'bezier' && p.length >= 4) {
      const mt = 1 - t;
      const mt2 = mt * mt;
      const mt3 = mt2 * mt;
      const t2 = t * t;
      const t3 = t2 * t;
      return {
        x: mt3 * p[0].x + 3 * mt2 * t * p[1].x + 3 * mt * t2 * p[2].x + t3 * p[3].x,
        y: mt3 * p[0].y + 3 * mt2 * t * p[1].y + 3 * mt * t2 * p[2].y + t3 * p[3].y
      };
    } else if (this.lineType === 'quadratic' && p.length >= 3) {
      const mt = 1 - t;
      const mt2 = mt * mt;
      const t2 = t * t;
      return {
        x: mt2 * p[0].x + 2 * mt * t * p[1].x + t2 * p[2].x,
        y: mt2 * p[0].y + 2 * mt * t * p[1].y + t2 * p[2].y
      };
    }
    return { x: 0, y: 0 };
  }
  
  // Get tangent (normalized direction) at parameter t
  getTangentOnCurve(t) {
    const p = this.points;
    let dx, dy;
    
    if (this.lineType === 'linear' && p.length >= 2) {
      dx = p[1].x - p[0].x;
      dy = p[1].y - p[0].y;
    } else if (this.lineType === 'bezier' && p.length >= 4) {
      const mt = 1 - t;
      const mt2 = mt * mt;
      const t2 = t * t;
      dx = -3 * mt2 * p[0].x + 3 * mt2 * p[1].x - 6 * mt * t * p[1].x + 6 * mt * t * p[2].x - 3 * t2 * p[2].x + 3 * t2 * p[3].x;
      dy = -3 * mt2 * p[0].y + 3 * mt2 * p[1].y - 6 * mt * t * p[1].y + 6 * mt * t * p[2].y - 3 * t2 * p[2].y + 3 * t2 * p[3].y;
    } else if (this.lineType === 'quadratic' && p.length >= 3) {
      const mt = 1 - t;
      dx = 2 * mt * (p[1].x - p[0].x) + 2 * t * (p[2].x - p[1].x);
      dy = 2 * mt * (p[1].y - p[0].y) + 2 * t * (p[2].y - p[1].y);
    } else {
      dx = 1;
      dy = 0;
    }
    
    const length = Math.sqrt(dx * dx + dy * dy);
    if (length > 0) {
      return { x: dx / length, y: dy / length };
    }
    return { x: 1, y: 0 };
  }
}

// ============================================
// Transition Element - Transition path markers
// Has special dash pattern: 10mm blocks at start/end
// ============================================
class TransitionElement extends Element {
  constructor(name = null) {
    super('Transition', name);
    this.thickness = 10; // Always 10mm
    this.color = '#000000'; // Always black
    this.pivotMode = 'center'; // 'start', 'center', 'end'
    
    // Always 2 points (linear), centered around (0,0)
    this.points = [
      new Node(-50, 0),
      new Node(50, 0)
    ];
  }
  
  // Get the index of the pivot point based on pivotMode
  getPivotPointIndex() {
    switch (this.pivotMode) {
      case 'start': return 0;
      case 'end': return 1;
      case 'center': return -1; // Center has no specific point index
      default: return 0;
    }
  }
  
  // Set pivot mode and update positions to maintain world geometry
  // 1. Track world coords of all control points
  // 2. Set object position based on mode
  // 3. Restore control points to their original world positions
  setPivotMode(newMode) {
    if (this.pivotMode === newMode) return;
    if (this.points.length < 2) {
      this.pivotMode = newMode;
      return;
    }
    
    // Step 1: Track world coordinates of all control points
    const worldPoints = this.getWorldPoints();
    const worldCoords = worldPoints.map(pt => ({ x: pt.x, y: pt.y }));
    
    // Step 2: Calculate new pivot world position based on mode
    let newPivotWorldX, newPivotWorldY;
    switch (newMode) {
      case 'start':
        newPivotWorldX = worldCoords[0].x;
        newPivotWorldY = worldCoords[0].y;
        break;
      case 'end':
        newPivotWorldX = worldCoords[1].x;
        newPivotWorldY = worldCoords[1].y;
        break;
      case 'center':
      default:
        newPivotWorldX = (worldCoords[0].x + worldCoords[1].x) / 2;
        newPivotWorldY = (worldCoords[0].y + worldCoords[1].y) / 2;
        break;
    }
    
    // Set the new pivot position (convert to local if parented)
    if (this.parent) {
      const parentPos = this.parent.getWorldPosition();
      this.pivot.x = newPivotWorldX - parentPos.x;
      this.pivot.y = newPivotWorldY - parentPos.y;
    } else {
      this.pivot.x = newPivotWorldX;
      this.pivot.y = newPivotWorldY;
    }
    
    // Step 3: Restore control points to their original world positions
    for (let i = 0; i < this.points.length; i++) {
      this.points[i].x = worldCoords[i].x - newPivotWorldX;
      this.points[i].y = worldCoords[i].y - newPivotWorldY;
    }
    
    this.pivotMode = newMode;
  }
  
  // Update center pivot position to be between start and end
  updateCenterPivot() {
    if (this.pivotMode !== 'center' || this.points.length < 2) return;
    
    // Step 1: Track world coordinates of all control points
    const worldPoints = this.getWorldPoints();
    const worldCoords = worldPoints.map(pt => ({ x: pt.x, y: pt.y }));
    
    // Step 2: Calculate center world position
    const newPivotWorldX = (worldCoords[0].x + worldCoords[1].x) / 2;
    const newPivotWorldY = (worldCoords[0].y + worldCoords[1].y) / 2;
    
    // Set the new pivot position (convert to local if parented)
    if (this.parent) {
      const parentPos = this.parent.getWorldPosition();
      this.pivot.x = newPivotWorldX - parentPos.x;
      this.pivot.y = newPivotWorldY - parentPos.y;
    } else {
      this.pivot.x = newPivotWorldX;
      this.pivot.y = newPivotWorldY;
    }
    
    // Step 3: Restore control points to their original world positions
    for (let i = 0; i < this.points.length; i++) {
      this.points[i].x = worldCoords[i].x - newPivotWorldX;
      this.points[i].y = worldCoords[i].y - newPivotWorldY;
    }
  }
  
  // Get SVG path data
  getPathData() {
    if (this.points.length < 2) return '';
    
    const worldPos = this.getWorldPosition();
    const p0 = { x: worldPos.x + this.points[0].x, y: worldPos.y + this.points[0].y };
    const p1 = { x: worldPos.x + this.points[1].x, y: worldPos.y + this.points[1].y };
    
    return `M ${p0.x} ${p0.y} L ${p1.x} ${p1.y}`;
  }
  
  // Get world positions of all control points
  getWorldPoints() {
    const worldPos = this.getWorldPosition();
    return this.points.map(pt => ({
      x: worldPos.x + pt.x,
      y: worldPos.y + pt.y,
      node: pt
    }));
  }
  
  // Get length
  getLength() {
    return distance(this.points[0].x, this.points[0].y, this.points[1].x, this.points[1].y);
  }
  
  // Get transition dash pattern: 8mm segments with 1mm gaps (matching OSP1)
  getDashPattern() {
    // 8mm solid, 1mm gap - repeated pattern
    return '8 1';
  }
}

// ============================================
// Path Element - Overdrive track segments with encoding
// ============================================
class PathElement extends Element {
  constructor(curveType = 'bezier', name = null) {
    super('Path', name);
    this.curveType = curveType; // 'linear', 'bezier', 'quadratic'
    this.pivotMode = 'center'; // 'start', 'center', 'end'
    
    // Track encoding properties
    this.segmentID = 0; // 0-127, 7-bit binary encoding
    this.reversed = false; // Inverts segment ID encoding (127 - segmentID)
    this.locationsReversed = false; // Reverses location ID ordering
    this.lanes = 16; // Number of data lanes (1-32)
    this.paddingLanes = 2; // Barrier/padding lanes on each side (0-8)
    this.resetPadding = 0; // Reset blocks between locations (0-10)
    this.addBorders = true; // Enable 17mm track borders
    
    // Single segment properties
    this.isSingle = false;
    this.singleType = 'encoded'; // 'encoded', 'upper-padding', 'lower-padding'
    this.startLocationID = 0;
    
    // Control points (relative to pivot)
    this.points = this.createDefaultPoints(curveType);
  }
  
  // Get the index of the pivot point based on pivotMode
  getPivotPointIndex() {
    switch (this.pivotMode) {
      case 'start': return 0;
      case 'end': return this.points.length - 1;
      case 'center': return -1; // Center has no specific point index
      default: return 0;
    }
  }
  
  // Set pivot mode and update positions to maintain world geometry
  // 1. Track world coords of all control points
  // 2. Set object position based on mode
  // 3. Restore control points to their original world positions
  setPivotMode(newMode) {
    if (this.pivotMode === newMode) return;
    if (this.points.length < 2) {
      this.pivotMode = newMode;
      return;
    }
    
    // Step 1: Track world coordinates of all control points
    const worldPoints = this.getWorldPoints();
    const worldCoords = worldPoints.map(pt => ({ x: pt.x, y: pt.y }));
    
    // Step 2: Calculate new pivot world position based on mode
    let newPivotWorldX, newPivotWorldY;
    switch (newMode) {
      case 'start':
        newPivotWorldX = worldCoords[0].x;
        newPivotWorldY = worldCoords[0].y;
        break;
      case 'end':
        newPivotWorldX = worldCoords[worldCoords.length - 1].x;
        newPivotWorldY = worldCoords[worldCoords.length - 1].y;
        break;
      case 'center':
      default:
        newPivotWorldX = (worldCoords[0].x + worldCoords[worldCoords.length - 1].x) / 2;
        newPivotWorldY = (worldCoords[0].y + worldCoords[worldCoords.length - 1].y) / 2;
        break;
    }
    
    // Set the new pivot position (convert to local if parented)
    if (this.parent) {
      const parentPos = this.parent.getWorldPosition();
      this.pivot.x = newPivotWorldX - parentPos.x;
      this.pivot.y = newPivotWorldY - parentPos.y;
    } else {
      this.pivot.x = newPivotWorldX;
      this.pivot.y = newPivotWorldY;
    }
    
    // Step 3: Restore control points to their original world positions
    for (let i = 0; i < this.points.length; i++) {
      this.points[i].x = worldCoords[i].x - newPivotWorldX;
      this.points[i].y = worldCoords[i].y - newPivotWorldY;
    }
    
    this.pivotMode = newMode;
  }
  
  // Update center pivot position to be between start and end
  updateCenterPivot() {
    if (this.pivotMode !== 'center' || this.points.length < 2) return;
    
    // Step 1: Track world coordinates of all control points
    const worldPoints = this.getWorldPoints();
    const worldCoords = worldPoints.map(pt => ({ x: pt.x, y: pt.y }));
    
    // Step 2: Calculate center world position
    const newPivotWorldX = (worldCoords[0].x + worldCoords[worldCoords.length - 1].x) / 2;
    const newPivotWorldY = (worldCoords[0].y + worldCoords[worldCoords.length - 1].y) / 2;
    
    // Set the new pivot position (convert to local if parented)
    if (this.parent) {
      const parentPos = this.parent.getWorldPosition();
      this.pivot.x = newPivotWorldX - parentPos.x;
      this.pivot.y = newPivotWorldY - parentPos.y;
    } else {
      this.pivot.x = newPivotWorldX;
      this.pivot.y = newPivotWorldY;
    }
    
    // Step 3: Restore control points to their original world positions
    for (let i = 0; i < this.points.length; i++) {
      this.points[i].x = worldCoords[i].x - newPivotWorldX;
      this.points[i].y = worldCoords[i].y - newPivotWorldY;
    }
  }
  
  createDefaultPoints(curveType) {
    // Points centered around (0,0) for center pivot mode
    switch (curveType) {
      case 'bezier':
        return [
          new Node(-75, 0),
          new Node(-25, 50),
          new Node(25, 50),
          new Node(75, 0)
        ];
      case 'quadratic':
        return [
          new Node(-75, 0),
          new Node(0, 75),
          new Node(75, 0)
        ];
      default: // linear
        return [
          new Node(-75, 0),
          new Node(75, 0)
        ];
    }
  }
  
  // Get SVG path data
  getPathData() {
    if (this.points.length < 2) return '';
    
    const worldPos = this.getWorldPosition();
    const p = this.points.map(pt => ({
      x: worldPos.x + pt.x,
      y: worldPos.y + pt.y
    }));
    
    if (this.curveType === 'linear' && p.length >= 2) {
      return `M ${p[0].x} ${p[0].y} L ${p[1].x} ${p[1].y}`;
    } else if (this.curveType === 'bezier' && p.length >= 4) {
      return `M ${p[0].x} ${p[0].y} C ${p[1].x} ${p[1].y}, ${p[2].x} ${p[2].y}, ${p[3].x} ${p[3].y}`;
    } else if (this.curveType === 'quadratic' && p.length >= 3) {
      return `M ${p[0].x} ${p[0].y} Q ${p[1].x} ${p[1].y}, ${p[2].x} ${p[2].y}`;
    }
    return '';
  }
  
  // Get world positions of all control points
  getWorldPoints() {
    const worldPos = this.getWorldPosition();
    return this.points.map(pt => ({
      x: worldPos.x + pt.x,
      y: worldPos.y + pt.y,
      node: pt
    }));
  }
  
  // Get arc length of curve
  getArcLength(samples = 100) {
    let length = 0;
    let prevPoint = this.getPointOnCurve(0);
    
    for (let i = 1; i <= samples; i++) {
      const t = i / samples;
      const point = this.getPointOnCurve(t);
      length += distance(prevPoint.x, prevPoint.y, point.x, point.y);
      prevPoint = point;
    }
    
    return length;
  }
  
  // Get point on curve at parameter t (0 to 1), in local coordinates
  getPointOnCurve(t) {
    const p = this.points;
    
    if (this.curveType === 'linear' && p.length >= 2) {
      return {
        x: p[0].x + t * (p[1].x - p[0].x),
        y: p[0].y + t * (p[1].y - p[0].y)
      };
    } else if (this.curveType === 'bezier' && p.length >= 4) {
      const mt = 1 - t;
      const mt2 = mt * mt;
      const mt3 = mt2 * mt;
      const t2 = t * t;
      const t3 = t2 * t;
      return {
        x: mt3 * p[0].x + 3 * mt2 * t * p[1].x + 3 * mt * t2 * p[2].x + t3 * p[3].x,
        y: mt3 * p[0].y + 3 * mt2 * t * p[1].y + 3 * mt * t2 * p[2].y + t3 * p[3].y
      };
    } else if (this.curveType === 'quadratic' && p.length >= 3) {
      const mt = 1 - t;
      const mt2 = mt * mt;
      const t2 = t * t;
      return {
        x: mt2 * p[0].x + 2 * mt * t * p[1].x + t2 * p[2].x,
        y: mt2 * p[0].y + 2 * mt * t * p[1].y + t2 * p[2].y
      };
    }
    return { x: 0, y: 0 };
  }
  
  // Get tangent (normalized direction) at parameter t
  getTangentOnCurve(t) {
    const p = this.points;
    let dx, dy;
    
    if (this.curveType === 'linear' && p.length >= 2) {
      dx = p[1].x - p[0].x;
      dy = p[1].y - p[0].y;
    } else if (this.curveType === 'bezier' && p.length >= 4) {
      const mt = 1 - t;
      const mt2 = mt * mt;
      const t2 = t * t;
      dx = -3 * mt2 * p[0].x + 3 * mt2 * p[1].x - 6 * mt * t * p[1].x + 6 * mt * t * p[2].x - 3 * t2 * p[2].x + 3 * t2 * p[3].x;
      dy = -3 * mt2 * p[0].y + 3 * mt2 * p[1].y - 6 * mt * t * p[1].y + 6 * mt * t * p[2].y - 3 * t2 * p[2].y + 3 * t2 * p[3].y;
    } else if (this.curveType === 'quadratic' && p.length >= 3) {
      const mt = 1 - t;
      dx = 2 * mt * (p[1].x - p[0].x) + 2 * t * (p[2].x - p[1].x);
      dy = 2 * mt * (p[1].y - p[0].y) + 2 * t * (p[2].y - p[1].y);
    } else {
      dx = 1;
      dy = 0;
    }
    
    const length = Math.sqrt(dx * dx + dy * dy);
    if (length > 0) {
      return { x: dx / length, y: dy / length };
    }
    return { x: 1, y: 0 };
  }
  
  // Calculate maximum locations based on arc length
  getMaxLocations() {
    const arcLength = this.getArcLength();
    const transitionLength = this.isSingle ? 0 : 20; // 10mm at each end
    const availableLength = arcLength - transitionLength;
    const locationLength = 140; // 7 bars + 7 spaces = 140mm
    return Math.max(0, Math.floor(availableLength / locationLength));
  }
}

class ImageElement extends Element {
  constructor(name = null) {
    super('Image', name);
    this.dataUrl = ''; // Base64 data URL of the image
    this.width = 100; // Width in mm
    this.height = 100; // Height in mm
    this.opacity = 1;
    this.rotation = 0; // Rotation in degrees
    this.scaleX = 1; // Scale X
    this.scaleY = 1; // Scale Y
    this.templateId = null; // Reference to source template
  }
  
  // Override to support transforms
  supportsTransform() {
    return true;
  }
  
  setFromTemplate(template) {
    this.dataUrl = template.dataUrl;
    this.templateId = template.id;
    this.name = template.name;
    
    // Load image to get natural dimensions
    const img = new Image();
    img.onload = () => {
      // Assume 1px = 0.25mm for reasonable sizing
      const scale = 0.25;
      this.width = img.naturalWidth * scale;
      this.height = img.naturalHeight * scale;
      renderScene();
    };
    img.src = template.dataUrl;
  }
  
  // Get bounding box corners for hit testing
  getBounds() {
    const pos = this.getWorldPosition();
    return {
      x: pos.x - this.width / 2,
      y: pos.y - this.height / 2,
      width: this.width,
      height: this.height
    };
  }
}

// ============================================
// Scene Management
// ============================================
const scene = {
  elements: [], // Root level elements
  selectedElement: null,
  
  addElement(element) {
    this.elements.push(element);
    return element;
  },
  
  removeElement(element) {
    // Remove from root list
    const index = this.elements.indexOf(element);
    if (index > -1) {
      this.elements.splice(index, 1);
    }
    // Remove from parent if has one
    if (element.parent) {
      element.parent.removeChild(element);
    }
    // Clear selection if this was selected
    if (this.selectedElement === element) {
      this.selectedElement = null;
    }
  },
  
  selectElement(element) {
    this.selectedElement = element;
  },
  
  clearSelection() {
    this.selectedElement = null;
  },
  
  findElementById(id) {
    const search = (elements) => {
      for (const el of elements) {
        if (el.id === id) return el;
        const found = search(el.children);
        if (found) return found;
      }
      return null;
    };
    return search(this.elements);
  },
  
  getAllElements() {
    const result = [];
    const collect = (elements) => {
      for (const el of elements) {
        result.push(el);
        collect(el.children);
      }
    };
    collect(this.elements);
    return result;
  },
  
  // Move element to new parent (null for root), preserving world position
  reparentElement(element, newParent, beforeElement = null) {
    // Prevent circular references
    if (newParent && (newParent === element || newParent.isDescendantOf(element))) {
      return false;
    }
    
    // Save world position before reparenting
    const worldPos = element.getWorldPosition();
    
    // Remove from current position
    if (element.parent) {
      element.parent.removeChild(element);
    } else {
      const index = this.elements.indexOf(element);
      if (index > -1) {
        this.elements.splice(index, 1);
      }
    }
    
    // Add to new position
    if (newParent) {
      if (beforeElement && newParent.children.includes(beforeElement)) {
        const insertIndex = newParent.children.indexOf(beforeElement);
        element.parent = newParent;
        newParent.children.splice(insertIndex, 0, element);
      } else {
        newParent.addChild(element);
      }
    } else {
      // Add to root
      element.parent = null;
      if (beforeElement && this.elements.includes(beforeElement)) {
        const insertIndex = this.elements.indexOf(beforeElement);
        this.elements.splice(insertIndex, 0, element);
      } else {
        this.elements.push(element);
      }
    }
    
    // Restore world position by adjusting local position
    if (newParent) {
      const newParentPos = newParent.getWorldPosition();
      element.setPosition(worldPos.x - newParentPos.x, worldPos.y - newParentPos.y);
    } else {
      element.setPosition(worldPos.x, worldPos.y);
    }
    
    return true;
  },
  
  clear() {
    this.elements = [];
    this.selectedElement = null;
    Element.counter = 1;
  }
};

// ============================================
// Undo/Redo System
// ============================================
const history = {
  undoStack: [],
  redoStack: [],
  maxSize: 50,
  
  // Save current state before making a change
  saveState(actionName = 'action') {
    const snapshot = this.createSnapshot();
    snapshot.actionName = actionName;
    this.undoStack.push(snapshot);
    
    // Limit stack size
    if (this.undoStack.length > this.maxSize) {
      this.undoStack.shift();
    }
    
    // Clear redo stack when new action is taken
    this.redoStack = [];
  },
  
  undo() {
    if (this.undoStack.length === 0) return false;
    
    // Save current state to redo stack
    const currentSnapshot = this.createSnapshot();
    this.redoStack.push(currentSnapshot);
    
    // Restore previous state
    const snapshot = this.undoStack.pop();
    this.restoreSnapshot(snapshot);
    return true;
  },
  
  redo() {
    if (this.redoStack.length === 0) return false;
    
    // Save current state to undo stack
    const currentSnapshot = this.createSnapshot();
    this.undoStack.push(currentSnapshot);
    
    // Restore redo state
    const snapshot = this.redoStack.pop();
    this.restoreSnapshot(snapshot);
    return true;
  },
  
  createSnapshot() {
    const serializeNode = (node) => ({
      id: node.id,
      x: node.x,
      y: node.y,
      rotation: node.rotation,
      scale: { x: node.scale.x, y: node.scale.y }
    });
    
    const serializeElement = (el) => {
      const base = {
        id: el.id,
        type: el.type,
        name: el.name,
        pivot: serializeNode(el.pivot),
        visible: el.visible,
        locked: el.locked,
        expanded: el.expanded,
        children: el.children.map(serializeElement)
      };
      
      // Add type-specific properties
      if (el.type === 'Line') {
        base.lineType = el.lineType;
        base.thickness = el.thickness;
        base.color = el.color;
        base.pivotMode = el.pivotMode;
        base.points = el.points.map(serializeNode);
      } else if (el.type === 'Transition') {
        base.thickness = el.thickness;
        base.color = el.color;
        base.pivotMode = el.pivotMode;
        base.points = el.points.map(serializeNode);
      } else if (el.type === 'Path') {
        base.curveType = el.curveType;
        base.pivotMode = el.pivotMode;
        base.segmentID = el.segmentID;
        base.reversed = el.reversed;
        base.locationsReversed = el.locationsReversed;
        base.lanes = el.lanes;
        base.paddingLanes = el.paddingLanes;
        base.resetPadding = el.resetPadding;
        base.addBorders = el.addBorders;
        base.isSingle = el.isSingle;
        base.singleType = el.singleType;
        base.startLocationID = el.startLocationID;
        base.points = el.points.map(serializeNode);
      }
      
      return base;
    };
    
    return {
      elements: scene.elements.map(serializeElement),
      selectedId: scene.selectedElement?.id || null
    };
  },
  
  restoreSnapshot(snapshot) {
    const deserializeNode = (data) => {
      const node = new Node(data.x, data.y);
      node.id = data.id;
      node.rotation = data.rotation || 0;
      node.scale = data.scale ? { x: data.scale.x, y: data.scale.y } : { x: 1, y: 1 };
      return node;
    };
    
    const deserializeElement = (data, parent = null) => {
      let el;
      switch (data.type) {
        case 'Empty':
          el = new EmptyElement();
          break;
        case 'Line':
          el = new LineElement(data.lineType);
          el.thickness = data.thickness || 1;
          el.color = data.color || '#000000';
          el.pivotMode = data.pivotMode || 'start';
          if (data.points) {
            el.points = data.points.map(deserializeNode);
          }
          break;
        case 'Transition':
          el = new TransitionElement();
          el.pivotMode = data.pivotMode || 'start';
          if (data.points) {
            el.points = data.points.map(deserializeNode);
          }
          break;
        case 'Path':
          el = new PathElement(data.curveType);
          el.pivotMode = data.pivotMode || 'start';
          el.segmentID = data.segmentID || 0;
          el.reversed = data.reversed || false;
          el.locationsReversed = data.locationsReversed || false;
          el.lanes = data.lanes || 16;
          el.paddingLanes = data.paddingLanes || 2;
          el.resetPadding = data.resetPadding || 0;
          el.addBorders = data.addBorders !== false;
          el.isSingle = data.isSingle || false;
          el.singleType = data.singleType || 'encoded';
          el.startLocationID = data.startLocationID || 0;
          if (data.points) {
            el.points = data.points.map(deserializeNode);
          }
          break;
        default:
          el = new EmptyElement();
      }
      
      el.id = data.id;
      el.name = data.name;
      el.pivot = deserializeNode(data.pivot);
      el.visible = data.visible;
      el.locked = data.locked;
      el.expanded = data.expanded;
      el.parent = parent;
      el.children = data.children.map(childData => deserializeElement(childData, el));
      
      return el;
    };
    
    // Clear scene without resetting counter
    scene.elements = [];
    scene.selectedElement = null;
    
    // Restore elements
    scene.elements = snapshot.elements.map(data => deserializeElement(data));
    
    // Restore selection
    if (snapshot.selectedId) {
      scene.selectedElement = scene.findElementById(snapshot.selectedId);
    }
  },
  
  clear() {
    this.undoStack = [];
    this.redoStack = [];
  },
  
  canUndo() {
    return this.undoStack.length > 0;
  },
  
  canRedo() {
    return this.redoStack.length > 0;
  }
};

// ============================================
// Application State
// ============================================
const state = {
  // Viewport
  zoom: 1,
  camera: { x: 0, y: 0 },
  
  // Interaction
  isPanning: false,
  panStart: { x: 0, y: 0 },
  isDraggingElement: false,
  dragStart: { x: 0, y: 0 },
  dragElementStart: { x: 0, y: 0 },
  
  // Control point dragging
  isDraggingControlPoint: false,
  dragControlPointIndex: -1,
  dragPointStart: { x: 0, y: 0 },
  
  // Selected control point (for showing gizmo on it)
  selectedControlPointIndex: -1,
  
  // Gizmo
  gizmoMode: 'translate', // 'translate', 'rotate', 'scale'
  isDraggingGizmo: false,
  gizmoAxis: null, // 'x', 'y', 'xy', 'ring'
  rotationStart: 0, // Starting rotation when drag began
  scaleStart: { x: 1, y: 1 }, // Starting scale when drag began
  dragAngleStart: 0, // Starting angle from element center when rotate drag began
  childStartPositions: null, // Map of child element IDs to original world positions
  
  // View
  exportMode: false,
  viewMode: 'simple',
  overdriveGridEnabled: false,
  
  // Export area (in world/mm coordinates)
  exportArea: {
    x: -200,
    y: -150,
    width: 400,
    height: 300
  },
  isDraggingExportArea: false,
  isResizingExportArea: false,
  exportResizeHandle: null, // 'nw', 'ne', 'sw', 'se', 'n', 's', 'e', 'w'
  exportDragStart: null,
  exportAreaStart: null,
  
  // Hierarchy drag-drop
  hierarchyDragElement: null,
  hierarchyDropTarget: null,
  hierarchyDropPosition: null, // 'before', 'inside', 'after'
  
  // Template drag
  templateDragId: null
};

// ============================================
// Constants
// ============================================
const CONSTANTS = {
  NODE_RADIUS: 6,           // Visual radius in screen pixels
  NODE_HIT_RADIUS: 10,      // Hit detection radius
  GIZMO_ARROW_LENGTH: 60,   // Gizmo arrow length in screen pixels
  GIZMO_ARROW_HEAD: 12,     // Arrow head size
  ZOOM_MIN: 0.1,
  ZOOM_MAX: 10,
  ZOOM_STEP: 1.2
};

// ============================================
// DOM Element Cache
// ============================================
const dom = {
  // Main containers
  app: null,
  workspace: null,
  workspaceSvg: null,
  viewport: null,
  elementsLayer: null,
  gizmoLayer: null,
  
  // Toolbar
  zoomLevel: null,
  zoomIn: null,
  zoomOut: null,
  zoomReset: null,
  cameraX: null,
  cameraY: null,
  viewMode: null,
  overdriveGridToggle: null,
  exportModeBtn: null,
  
  // Gizmo toolbar
  gizmoToolbar: null,
  gizmoTranslate: null,
  gizmoRotate: null,
  gizmoScale: null,
  
  // Panels
  hierarchyPanel: null,
  hierarchyTree: null,
  hierarchySearch: null,
  inspectorPanel: null,
  inspectorContent: null,
  
  // Resource browser
  resourceBrowser: null,
  resourceSearch: null,
  resourceContent: null,
  templatesTab: null,
  prefabsTab: null,
  tabButtons: null,
  
  // Resizers
  hierarchyInspectorResizer: null,
  rightPanelResizer: null,
  rightPanels: null,
  
  // Grids
  gridBg: null,
  overdriveGridBg: null
};

// Cache all DOM elements
function cacheDOMElements() {
  dom.app = document.getElementById('app');
  dom.workspace = document.getElementById('workspace');
  dom.workspaceSvg = document.getElementById('workspace-svg');
  dom.viewport = document.getElementById('viewport');
  dom.elementsLayer = document.getElementById('elements-layer');
  dom.gizmoLayer = document.getElementById('gizmo-layer');
  
  // Toolbar
  dom.zoomLevel = document.getElementById('zoom-level');
  dom.zoomIn = document.getElementById('zoom-in');
  dom.zoomOut = document.getElementById('zoom-out');
  dom.zoomReset = document.getElementById('zoom-reset');
  dom.cameraX = document.getElementById('camera-x');
  dom.cameraY = document.getElementById('camera-y');
  dom.viewMode = document.getElementById('view-mode');
  dom.overdriveGridToggle = document.getElementById('overdrive-grid-toggle');
  dom.exportModeBtn = document.getElementById('export-mode-btn');
  
  // Gizmo toolbar
  dom.gizmoToolbar = document.getElementById('gizmo-toolbar');
  dom.gizmoTranslate = document.getElementById('gizmo-translate');
  dom.gizmoRotate = document.getElementById('gizmo-rotate');
  dom.gizmoScale = document.getElementById('gizmo-scale');
  
  // Panels
  dom.hierarchyPanel = document.getElementById('hierarchy-panel');
  dom.hierarchyTree = document.getElementById('hierarchy-tree');
  dom.hierarchySearch = document.getElementById('hierarchy-search');
  dom.inspectorPanel = document.getElementById('inspector-panel');
  dom.inspectorContent = document.getElementById('inspector-content');
  
  // Resource browser
  dom.resourceBrowser = document.getElementById('resource-browser');
  dom.resourceSearch = document.getElementById('resource-search');
  dom.resourceContent = document.getElementById('resource-content');
  dom.templatesTab = document.getElementById('templates-tab');
  dom.prefabsTab = document.getElementById('prefabs-tab');
  dom.tabButtons = document.querySelectorAll('.tab-btn');
  
  // Resizers
  dom.hierarchyInspectorResizer = document.getElementById('hierarchy-inspector-resizer');
  dom.rightPanelResizer = document.getElementById('right-panel-resizer');
  dom.rightPanels = document.getElementById('right-panels');
  
  // Grids
  dom.gridBg = document.getElementById('grid-bg');
  dom.overdriveGridBg = document.getElementById('overdrive-grid-bg');
}
