/**
 * Overdrive Spline Tool 2 - Gizmos
 * Handles workspace interactions (pan, zoom, element selection, dragging)
 */

// ============================================
// Gizmo Initialization
// ============================================
function setupGizmos() {
  // Mouse wheel zoom
  dom.workspace.addEventListener('wheel', handleWheel, { passive: false });
  
  // Mouse controls for pan and element interaction
  dom.workspace.addEventListener('mousedown', handleWorkspaceMouseDown);
  document.addEventListener('mousemove', handleWorkspaceMouseMove);
  document.addEventListener('mouseup', handleWorkspaceMouseUp);
  
  // Template drop handling
  dom.workspace.addEventListener('dragover', (e) => {
    if (state.templateDragId) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
    }
  });
  
  dom.workspace.addEventListener('drop', (e) => {
    const templateId = e.dataTransfer.getData('application/x-template-id') || state.templateDragId;
    if (templateId) {
      e.preventDefault();
      const template = getTemplateById(templateId);
      if (template) {
        const worldPos = screenToWorld(e.clientX, e.clientY);
        
        // Create ImageElement from template
        undoHistory.saveState('add image');
        const imageEl = new ImageElement();
        imageEl.setPosition(worldPos.x, worldPos.y);
        imageEl.setFromTemplate(template);
        scene.addElement(imageEl);
        scene.select(imageEl);
        
        renderScene();
        updateHierarchy();
        updateInspector();
      }
    }
  });
}

// ============================================
// Coordinate Conversion
// ============================================
function screenToWorld(screenX, screenY) {
  const rect = dom.workspace.getBoundingClientRect();
  return {
    x: (screenX - rect.left - state.camera.x) / state.zoom,
    y: (screenY - rect.top - state.camera.y) / state.zoom
  };
}

function worldToScreen(worldX, worldY) {
  const rect = dom.workspace.getBoundingClientRect();
  return {
    x: worldX * state.zoom + state.camera.x + rect.left,
    y: worldY * state.zoom + state.camera.y + rect.top
  };
}

// ============================================
// Hit Testing
// ============================================

// Hit test for export area - returns 'move', handle direction ('nw', 'ne', etc.), or null
function hitTestExportArea(worldPos) {
  const area = state.exportArea;
  const handleSize = 12 / state.zoom; // Slightly larger for easier clicking
  
  // Check handles first (corners and edges)
  const handles = [
    { id: 'nw', x: area.x, y: area.y },
    { id: 'ne', x: area.x + area.width, y: area.y },
    { id: 'sw', x: area.x, y: area.y + area.height },
    { id: 'se', x: area.x + area.width, y: area.y + area.height },
    { id: 'n', x: area.x + area.width / 2, y: area.y },
    { id: 's', x: area.x + area.width / 2, y: area.y + area.height },
    { id: 'w', x: area.x, y: area.y + area.height / 2 },
    { id: 'e', x: area.x + area.width, y: area.y + area.height / 2 }
  ];
  
  for (const h of handles) {
    if (Math.abs(worldPos.x - h.x) <= handleSize / 2 && Math.abs(worldPos.y - h.y) <= handleSize / 2) {
      return h.id;
    }
  }
  
  // Check if inside the rectangle for moving
  if (worldPos.x >= area.x && worldPos.x <= area.x + area.width &&
      worldPos.y >= area.y && worldPos.y <= area.y + area.height) {
    return 'move';
  }
  
  return null;
}

function hitTestElements(screenX, screenY) {
  const worldPos = screenToWorld(screenX, screenY);
  const hitRadius = CONSTANTS.NODE_HIT_RADIUS / state.zoom;
  
  // Check all elements (selected element gets priority)
  const allElements = scene.getAllElements();
  
  // Element types with control points
  const hasControlPoints = (el) => (el.type === 'Line' || el.type === 'Transition' || el.type === 'Path') && el.points;
  
  // Get the untargetable point index based on pivot mode
  const getUntargetableIndex = (el) => {
    if (!el.pivotMode) return -1;
    switch (el.pivotMode) {
      case 'start': return 0;
      case 'end': return el.points.length - 1;
      default: return -1; // center mode allows all points
    }
  };
  
  // Check selected element first
  if (scene.selectedElement) {
    // For elements with control points, check them first
    if (hasControlPoints(scene.selectedElement)) {
      const worldPoints = scene.selectedElement.getWorldPoints();
      const untargetable = getUntargetableIndex(scene.selectedElement);
      for (let i = 0; i < worldPoints.length; i++) {
        // Skip the pivot point - it's untargetable
        if (i === untargetable) continue;
        const pt = worldPoints[i];
        const dist = distance(worldPos.x, worldPos.y, pt.x, pt.y);
        if (dist <= hitRadius) {
          return { element: scene.selectedElement, pointIndex: i };
        }
      }
    }
    
    const pos = scene.selectedElement.getWorldPosition();
    const dist = distance(worldPos.x, worldPos.y, pos.x, pos.y);
    if (dist <= hitRadius) {
      return { element: scene.selectedElement, pointIndex: -1 };
    }
  }
  
  // Check other elements
  for (const el of allElements) {
    if (el === scene.selectedElement) continue;
    if (el.isLocked()) continue;
    
    // For elements with control points, check them first
    if (hasControlPoints(el)) {
      const worldPoints = el.getWorldPoints();
      const untargetable = getUntargetableIndex(el);
      for (let i = 0; i < worldPoints.length; i++) {
        // Skip the pivot point - it's untargetable
        if (i === untargetable) continue;
        const pt = worldPoints[i];
        const dist = distance(worldPos.x, worldPos.y, pt.x, pt.y);
        if (dist <= hitRadius) {
          return { element: el, pointIndex: i };
        }
      }
    }
    
    const pos = el.getWorldPosition();
    const dist = distance(worldPos.x, worldPos.y, pos.x, pos.y);
    
    if (dist <= hitRadius) {
      return { element: el, pointIndex: -1 };
    }
  }
  
  return null;
}

function hitTestGizmo(screenX, screenY) {
  if (!scene.selectedElement) return null;
  
  // Determine gizmo position - either on selected control point or element pivot
  let pos;
  const el = scene.selectedElement;
  const hasControlPoints = (el.type === 'Line' || el.type === 'Transition' || el.type === 'Path') && el.points;
  
  if (hasControlPoints && state.selectedControlPointIndex >= 0 && state.selectedControlPointIndex < el.points.length) {
    // Gizmo is on selected control point
    const worldPoints = el.getWorldPoints();
    pos = { x: worldPoints[state.selectedControlPointIndex].x, y: worldPoints[state.selectedControlPointIndex].y };
  } else {
    // Gizmo is on element pivot
    pos = el.getWorldPosition();
  }
  
  const screenPos = worldToScreen(pos.x, pos.y);
  const dx = screenX - screenPos.x;
  const dy = screenY - screenPos.y;
  
  const arrowLength = CONSTANTS.GIZMO_ARROW_LENGTH;
  const hitRadius = 15;
  
  if (state.gizmoMode === 'translate' || state.gizmoMode === 'scale') {
    // Check center (for free drag in translate, uniform scale in scale)
    const centerDist = Math.sqrt(dx * dx + dy * dy);
    if (centerDist < hitRadius) {
      return 'xy';
    }
    // Check X axis
    if (dx > 10 && dx < arrowLength + hitRadius && Math.abs(dy) < hitRadius) {
      return 'x';
    }
    // Check Y axis
    if (dy > 10 && dy < arrowLength + hitRadius && Math.abs(dx) < hitRadius) {
      return 'y';
    }
  } else if (state.gizmoMode === 'rotate') {
    const dist = Math.sqrt(dx * dx + dy * dy);
    const ringRadius = arrowLength * 0.8;
    if (Math.abs(dist - ringRadius) < hitRadius) {
      return 'ring';
    }
  }
  
  return null;
}

// ============================================
// Mouse Handling
// ============================================
function handleWorkspaceMouseDown(e) {
  // Ignore if clicking on gizmo toolbar
  if (e.target.closest('#gizmo-toolbar')) return;
  
  const screenX = e.clientX;
  const screenY = e.clientY;
  
  // Export mode - handle export area interactions
  if (state.exportMode && e.button === 0) {
    const worldPos = screenToWorld(screenX, screenY);
    const exportHit = hitTestExportArea(worldPos);
    
    if (exportHit) {
      state.dragStart = { x: screenX, y: screenY };
      state.exportAreaStart = { ...state.exportArea };
      
      if (exportHit === 'move') {
        state.isDraggingExportArea = true;
      } else {
        state.isResizingExportArea = true;
        state.exportResizeHandle = exportHit;
      }
      e.preventDefault();
      return;
    }
  }
  
  // Skip normal element interaction in export mode
  if (state.exportMode) {
    // Still allow panning
    if (e.button === 1 || e.button === 0) {
      state.isPanning = true;
      state.panStart = { x: e.clientX - state.camera.x, y: e.clientY - state.camera.y };
      dom.workspace.classList.add('panning');
      e.preventDefault();
    }
    return;
  }
  
  // Check gizmo first (if element selected)
  const gizmoHit = hitTestGizmo(screenX, screenY);
  if (gizmoHit && e.button === 0) {
    // Save state for undo before starting gizmo drag
    undoHistory.saveState('transform');
    
    state.isDraggingGizmo = true;
    state.gizmoAxis = gizmoHit;
    state.dragStart = { x: screenX, y: screenY };
    const pos = scene.selectedElement.getWorldPosition();
    state.dragElementStart = { x: pos.x, y: pos.y };
    
    // Also save control point start position if gizmo is on a control point
    const el = scene.selectedElement;
    const hasControlPoints = (el.type === 'Line' || el.type === 'Transition' || el.type === 'Path') && el.points;
    if (hasControlPoints && state.selectedControlPointIndex >= 0 && state.selectedControlPointIndex < el.points.length) {
      const pt = el.points[state.selectedControlPointIndex];
      state.dragPointStart = { x: pt.x, y: pt.y };
    }
    
    // Save starting rotation/scale for gizmo drag (from pivot node)
    state.rotationStart = scene.selectedElement.pivot.rotation;
    state.scaleStart = { x: scene.selectedElement.pivot.scale.x, y: scene.selectedElement.pivot.scale.y };
    
    // Calculate starting angle from element center to mouse (for rotation)
    const worldMouse = screenToWorld(screenX, screenY);
    state.dragAngleStart = Math.atan2(worldMouse.y - pos.y, worldMouse.x - pos.x) * 180 / Math.PI;
    
    // Store original child positions for rotate/scale
    state.childStartPositions = captureChildPositions(scene.selectedElement);
    
    e.preventDefault();
    return;
  }
  
  // Check if clicking on an element or control point
  const hitResult = hitTestElements(screenX, screenY);
  
  if (hitResult && e.button === 0) {
    const hitElement = hitResult.element;
    const pointIndex = hitResult.pointIndex;
    
    scene.selectElement(hitElement);
    
    // Save state for undo before starting drag
    undoHistory.saveState('move');
    
    // Check if this is an element with control points and pivot mode
    const hasControlPoints = (hitElement.type === 'Line' || hitElement.type === 'Transition' || hitElement.type === 'Path') && hitElement.points;
    
    if (pointIndex >= 0 && hasControlPoints) {
      // Check if clicking on the pivot point (start or end mode)
      const pivotIdx = hitElement.getPivotPointIndex();
      
      if (pivotIdx >= 0 && pointIndex === pivotIdx) {
        // Clicking on pivot point - move the whole element
        state.isDraggingElement = true;
        state.selectedControlPointIndex = -1;
        state.dragStart = { x: screenX, y: screenY };
        const pos = hitElement.getWorldPosition();
        state.dragElementStart = { x: pos.x, y: pos.y };
      } else {
        // Dragging a regular control point
        state.isDraggingControlPoint = true;
        state.dragControlPointIndex = pointIndex;
        state.selectedControlPointIndex = pointIndex;
        state.dragStart = { x: screenX, y: screenY };
        const pt = hitElement.points[pointIndex];
        state.dragPointStart = { x: pt.x, y: pt.y };
      }
    } else if (pointIndex >= 0) {
      // Dragging a control point on empty element or similar
      state.isDraggingControlPoint = true;
      state.dragControlPointIndex = pointIndex;
      state.selectedControlPointIndex = pointIndex;
      state.dragStart = { x: screenX, y: screenY };
      const pt = hitElement.points[pointIndex];
      state.dragPointStart = { x: pt.x, y: pt.y };
    } else {
      // Dragging the element pivot
      state.isDraggingElement = true;
      state.selectedControlPointIndex = -1;
      state.dragStart = { x: screenX, y: screenY };
      const pos = hitElement.getWorldPosition();
      state.dragElementStart = { x: pos.x, y: pos.y };
    }
    
    updateHierarchy();
    updateInspector();
    updateGizmoButtons();
    renderScene();
    e.preventDefault();
    return;
  }
  
  // Click on empty space - deselect
  if (e.button === 0 && !hitResult) {
    scene.clearSelection();
    state.selectedControlPointIndex = -1;
    updateHierarchy();
    updateInspector();
    updateGizmoButtons();
    renderScene();
  }
  
  // Middle mouse button or left click on empty space for panning
  if (e.button === 1 || (e.button === 0 && !hitResult)) {
    state.isPanning = true;
    state.panStart = { x: e.clientX - state.camera.x, y: e.clientY - state.camera.y };
    dom.workspace.classList.add('panning');
    e.preventDefault();
  }
}

function handleWorkspaceMouseMove(e) {
  // Export mode - handle export area drag/resize
  if (state.isDraggingExportArea) {
    const dx = (e.clientX - state.dragStart.x) / state.zoom;
    const dy = (e.clientY - state.dragStart.y) / state.zoom;
    
    state.exportArea.x = Math.round(state.exportAreaStart.x + dx);
    state.exportArea.y = Math.round(state.exportAreaStart.y + dy);
    
    updateExportControls();
    renderScene();
    return;
  }
  
  if (state.isResizingExportArea) {
    const dx = (e.clientX - state.dragStart.x) / state.zoom;
    const dy = (e.clientY - state.dragStart.y) / state.zoom;
    const handle = state.exportResizeHandle;
    const start = state.exportAreaStart;
    
    let newX = start.x;
    let newY = start.y;
    let newW = start.width;
    let newH = start.height;
    
    // Handle resize based on which handle is being dragged
    if (handle.includes('w')) {
      newX = start.x + dx;
      newW = start.width - dx;
    }
    if (handle.includes('e')) {
      newW = start.width + dx;
    }
    if (handle.includes('n')) {
      newY = start.y + dy;
      newH = start.height - dy;
    }
    if (handle.includes('s')) {
      newH = start.height + dy;
    }
    
    // Enforce minimum size
    if (newW >= 10) {
      state.exportArea.x = Math.round(newX);
      state.exportArea.width = Math.round(newW);
    }
    if (newH >= 10) {
      state.exportArea.y = Math.round(newY);
      state.exportArea.height = Math.round(newH);
    }
    
    updateExportControls();
    renderScene();
    return;
  }
  
  // Dragging gizmo
  if (state.isDraggingGizmo && scene.selectedElement) {
    handleGizmoDrag(e);
    return;
  }
  
  // Dragging control point
  if (state.isDraggingControlPoint && scene.selectedElement) {
    const dx = (e.clientX - state.dragStart.x) / state.zoom;
    const dy = (e.clientY - state.dragStart.y) / state.zoom;
    
    // Calculate new position in world space first, then snap
    const worldPos = scene.selectedElement.getWorldPosition();
    let worldX = worldPos.x + state.dragPointStart.x + dx;
    let worldY = worldPos.y + state.dragPointStart.y + dy;
    
    // Snap to world grid with Ctrl (ignoring parent misalignment)
    if (e.ctrlKey) {
      const snap = getSnapScale(state.zoom);
      worldX = Math.round(worldX / snap) * snap;
      worldY = Math.round(worldY / snap) * snap;
    } else {
      worldX = Math.round(worldX);
      worldY = Math.round(worldY);
    }
    
    // Convert back to local coordinates
    const newX = worldX - worldPos.x;
    const newY = worldY - worldPos.y;
    
    const pt = scene.selectedElement.points[state.dragControlPointIndex];
    if (pt) {
      pt.x = newX;
      pt.y = newY;
      
      // Note: We don't auto-update center pivot during drag to avoid feedback loops
      // The pivot only recenters when explicitly switching to center mode
    }
    
    renderScene();
    updateInspector();
    return;
  }
  
  // Dragging element
  if (state.isDraggingElement && scene.selectedElement) {
    const dx = (e.clientX - state.dragStart.x) / state.zoom;
    const dy = (e.clientY - state.dragStart.y) / state.zoom;
    
    // Calculate new world position
    let newX = state.dragElementStart.x + dx;
    let newY = state.dragElementStart.y + dy;
    
    // Snap to world grid with Ctrl (ignoring parent misalignment)
    if (e.ctrlKey) {
      const snap = getSnapScale(state.zoom);
      newX = Math.round(newX / snap) * snap;
      newY = Math.round(newY / snap) * snap;
    } else {
      newX = Math.round(newX);
      newY = Math.round(newY);
    }
    
    // Convert world position to local if element has parent
    if (scene.selectedElement.parent) {
      const parentPos = scene.selectedElement.parent.getWorldPosition();
      scene.selectedElement.setPosition(newX - parentPos.x, newY - parentPos.y);
    } else {
      scene.selectedElement.setPosition(newX, newY);
    }
    
    renderScene();
    updateInspector();
    return;
  }
  
  // Panning
  if (state.isPanning) {
    state.camera.x = e.clientX - state.panStart.x;
    state.camera.y = e.clientY - state.panStart.y;
    updateViewport();
  }
}

function handleWorkspaceMouseUp(e) {
  // Export area interactions
  if (state.isDraggingExportArea) {
    state.isDraggingExportArea = false;
    state.exportAreaStart = null;
  }
  
  if (state.isResizingExportArea) {
    state.isResizingExportArea = false;
    state.exportResizeHandle = null;
    state.exportAreaStart = null;
  }
  
  if (state.isDraggingGizmo) {
    // Recenter pivot if we were dragging a control point in center mode
    const el = scene.selectedElement;
    if (el && el.pivotMode === 'center' && el.updateCenterPivot) {
      el.updateCenterPivot();
    }
    state.isDraggingGizmo = false;
    state.gizmoAxis = null;
    renderScene();
    updateInspector();
  }
  
  if (state.isDraggingElement) {
    state.isDraggingElement = false;
  }
  
  if (state.isDraggingControlPoint) {
    // Recenter pivot if we were dragging a control point in center mode
    const el = scene.selectedElement;
    if (el && el.pivotMode === 'center' && el.updateCenterPivot) {
      el.updateCenterPivot();
    }
    state.isDraggingControlPoint = false;
    state.dragControlPointIndex = -1;
    renderScene();
    updateInspector();
    // Keep selectedControlPointIndex for gizmo display
  }
  
  if (state.isPanning) {
    state.isPanning = false;
    dom.workspace.classList.remove('panning');
  }
}

function handleGizmoDrag(e) {
  const el = scene.selectedElement;
  if (!el) return;
  
  const dx = (e.clientX - state.dragStart.x) / state.zoom;
  const dy = (e.clientY - state.dragStart.y) / state.zoom;
  
  // Check if we're dragging a control point's gizmo
  const hasControlPoints = (el.type === 'Line' || el.type === 'Transition' || el.type === 'Path') && el.points;
  const isControlPointGizmo = hasControlPoints && state.selectedControlPointIndex >= 0 && state.selectedControlPointIndex < el.points.length;
  
  if (state.gizmoMode === 'translate') {
    if (isControlPointGizmo) {
      // Moving a control point via gizmo
      const pt = el.points[state.selectedControlPointIndex];
      let newX = state.dragPointStart.x;
      let newY = state.dragPointStart.y;
      
      if (state.gizmoAxis === 'x') {
        newX = state.dragPointStart.x + dx;
      } else if (state.gizmoAxis === 'y') {
        newY = state.dragPointStart.y + dy;
      } else if (state.gizmoAxis === 'xy') {
        newX = state.dragPointStart.x + dx;
        newY = state.dragPointStart.y + dy;
      }
      
      // Snap with Ctrl using zoom-based snap scale
      const worldPos = el.getWorldPosition();
      if (e.ctrlKey) {
        const snap = getSnapScale(state.zoom);
        const worldX = worldPos.x + newX;
        const worldY = worldPos.y + newY;
        newX = Math.round(worldX / snap) * snap - worldPos.x;
        newY = Math.round(worldY / snap) * snap - worldPos.y;
      } else {
        newX = Math.round(newX);
        newY = Math.round(newY);
      }
      
      pt.x = newX;
      pt.y = newY;
      
      // Note: We don't auto-update center pivot during drag to avoid feedback loops
      // The pivot only recenters when explicitly switching to center mode
    } else {
      // Moving element via gizmo
      let newX = state.dragElementStart.x;
      let newY = state.dragElementStart.y;
      
      if (state.gizmoAxis === 'x') {
        newX = state.dragElementStart.x + dx;
      } else if (state.gizmoAxis === 'y') {
        newY = state.dragElementStart.y + dy;
      } else if (state.gizmoAxis === 'xy') {
        newX = state.dragElementStart.x + dx;
        newY = state.dragElementStart.y + dy;
      }
      
      // Snap with Ctrl using zoom-based snap scale
      if (e.ctrlKey) {
        const snap = getSnapScale(state.zoom);
        newX = Math.round(newX / snap) * snap;
        newY = Math.round(newY / snap) * snap;
      } else {
        newX = Math.round(newX);
        newY = Math.round(newY);
      }
      
      // Convert to local position
      if (el.parent) {
        const parentPos = el.parent.getWorldPosition();
        el.setPosition(newX - parentPos.x, newY - parentPos.y);
      } else {
        el.setPosition(newX, newY);
      }
    }
  } else if (state.gizmoMode === 'rotate' && state.gizmoAxis === 'ring') {
    // Calculate current angle from element center to mouse
    const pos = el.getWorldPosition();
    const worldMouse = screenToWorld(e.clientX, e.clientY);
    const currentAngle = Math.atan2(worldMouse.y - pos.y, worldMouse.x - pos.x) * 180 / Math.PI;
    
    // Calculate delta from start angle
    let deltaAngle = currentAngle - state.dragAngleStart;
    let newRotation = state.rotationStart + deltaAngle;
    
    // Snap to 15 degree increments with Ctrl
    if (e.ctrlKey) {
      newRotation = Math.round(newRotation / 15) * 15;
    } else {
      newRotation = Math.round(newRotation);
    }
    
    // Normalize to -180 to 180
    while (newRotation > 180) newRotation -= 360;
    while (newRotation < -180) newRotation += 360;
    
    // Store rotation on pivot node
    el.pivot.rotation = newRotation;
    
    // Apply rotation to children - calculate delta from original
    const rotationDelta = newRotation - state.rotationStart;
    applyRotationToChildren(el, pos, rotationDelta);
    
  } else if (state.gizmoMode === 'scale') {
    // Calculate scale based on drag distance
    const scaleSensitivity = 0.01;
    let newScaleX = state.scaleStart.x;
    let newScaleY = state.scaleStart.y;
    
    if (state.gizmoAxis === 'x') {
      newScaleX = state.scaleStart.x + dx * scaleSensitivity;
      newScaleX = Math.max(0.1, newScaleX);
      if (e.ctrlKey) {
        newScaleX = Math.round(newScaleX * 10) / 10;
      } else {
        newScaleX = Math.round(newScaleX * 100) / 100;
      }
    } else if (state.gizmoAxis === 'y') {
      newScaleY = state.scaleStart.y + dy * scaleSensitivity;
      newScaleY = Math.max(0.1, newScaleY);
      if (e.ctrlKey) {
        newScaleY = Math.round(newScaleY * 10) / 10;
      } else {
        newScaleY = Math.round(newScaleY * 100) / 100;
      }
    } else if (state.gizmoAxis === 'xy') {
      const dist = (dx + dy) * scaleSensitivity / 2;
      let newScale = state.scaleStart.x + dist;
      newScale = Math.max(0.1, newScale);
      if (e.ctrlKey) {
        newScale = Math.round(newScale * 10) / 10;
      } else {
        newScale = Math.round(newScale * 100) / 100;
      }
      newScaleX = newScale;
      newScaleY = newScale;
    }
    
    // Store scale on pivot node
    el.pivot.scale.x = newScaleX;
    el.pivot.scale.y = newScaleY;
    
    // Apply scale to children
    const pos = el.getWorldPosition();
    const scaleFactorX = newScaleX / state.scaleStart.x;
    const scaleFactorY = newScaleY / state.scaleStart.y;
    applyScaleToChildren(el, pos, scaleFactorX, scaleFactorY);
  }
  
  renderScene();
  updateInspector();
}

// ============================================
// Child Transform Helpers
// ============================================

// Capture original positions of all children and their control points recursively
function captureChildPositions(element) {
  const positions = new Map();
  const controlPoints = new Map();
  
  const capture = (children) => {
    for (const child of children) {
      const worldPos = child.getWorldPosition();
      positions.set(child.id, { x: worldPos.x, y: worldPos.y });
      
      // Capture control points in world coordinates
      if (child.points && child.points.length > 0) {
        const worldPoints = child.points.map(pt => ({
          x: worldPos.x + pt.x,
          y: worldPos.y + pt.y
        }));
        controlPoints.set(child.id, worldPoints);
      }
      
      capture(child.children);
    }
  };
  
  capture(element.children);
  
  // Store both maps
  return { positions, controlPoints };
}

// Apply rotation to all children using their original positions
function applyRotationToChildren(element, pivotPos, rotationDelta) {
  const data = state.childStartPositions;
  if (!data) return;
  
  const { positions: childPositions, controlPoints: childControlPoints } = data;
  
  const applyToChild = (child) => {
    const originalPos = childPositions.get(child.id);
    if (!originalPos) return;
    
    // Rotate the original position around the pivot
    const rotated = rotatePoint(originalPos.x, originalPos.y, pivotPos.x, pivotPos.y, rotationDelta);
    
    // Convert back to local coordinates
    if (child.parent) {
      const parentPos = child.parent.getWorldPosition();
      child.setPosition(
        Math.round(rotated.x - parentPos.x),
        Math.round(rotated.y - parentPos.y)
      );
    } else {
      child.setPosition(Math.round(rotated.x), Math.round(rotated.y));
    }
    
    // Rotate control points
    const originalControlPoints = childControlPoints.get(child.id);
    if (originalControlPoints && child.points) {
      const childWorldPos = child.getWorldPosition();
      for (let i = 0; i < child.points.length && i < originalControlPoints.length; i++) {
        const origPt = originalControlPoints[i];
        const rotatedPt = rotatePoint(origPt.x, origPt.y, pivotPos.x, pivotPos.y, rotationDelta);
        // Convert to local coordinates relative to element pivot
        child.points[i].x = Math.round(rotatedPt.x - childWorldPos.x);
        child.points[i].y = Math.round(rotatedPt.y - childWorldPos.y);
      }
    }
    
    // Recursively apply to grandchildren
    for (const grandchild of child.children) {
      applyToChild(grandchild);
    }
  };
  
  for (const child of element.children) {
    applyToChild(child);
  }
}

// Apply scale to all children using their original positions
function applyScaleToChildren(element, pivotPos, scaleFactorX, scaleFactorY) {
  const data = state.childStartPositions;
  if (!data) return;
  
  const { positions: childPositions, controlPoints: childControlPoints } = data;
  
  const applyToChild = (child) => {
    const originalPos = childPositions.get(child.id);
    if (!originalPos) return;
    
    // Scale the original position relative to the pivot
    const scaled = scalePoint(originalPos.x, originalPos.y, pivotPos.x, pivotPos.y, scaleFactorX, scaleFactorY);
    
    // Convert back to local coordinates
    if (child.parent) {
      const parentPos = child.parent.getWorldPosition();
      child.setPosition(
        Math.round(scaled.x - parentPos.x),
        Math.round(scaled.y - parentPos.y)
      );
    } else {
      child.setPosition(Math.round(scaled.x), Math.round(scaled.y));
    }
    
    // Recursively apply to grandchildren
    for (const grandchild of child.children) {
      applyToChild(grandchild);
    }
  };
  
  for (const child of element.children) {
    applyToChild(child);
  }
}

// ============================================
// Zoom Handling
// ============================================
function handleWheel(e) {
  e.preventDefault();
  const delta = e.deltaY > 0 ? 1 / CONSTANTS.ZOOM_STEP : CONSTANTS.ZOOM_STEP;
  
  const rect = dom.workspace.getBoundingClientRect();
  const mouseX = e.clientX - rect.left;
  const mouseY = e.clientY - rect.top;
  
  // Get world position under mouse
  const worldX = (mouseX - state.camera.x) / state.zoom;
  const worldY = (mouseY - state.camera.y) / state.zoom;
  
  // Apply new zoom
  const newZoom = clamp(state.zoom * delta, CONSTANTS.ZOOM_MIN, CONSTANTS.ZOOM_MAX);
  
  // Adjust camera so zoom centers on mouse position
  state.camera.x = mouseX - worldX * newZoom;
  state.camera.y = mouseY - worldY * newZoom;
  state.zoom = newZoom;
  
  updateViewport();
  renderScene();
}
