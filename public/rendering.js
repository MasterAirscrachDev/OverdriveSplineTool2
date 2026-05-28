/**
 * Overdrive Spline Tool 2 - Rendering
 * Handles all visual rendering (SVG, hierarchy, inspector)
 */

// ============================================
// Scene Rendering
// ============================================
function renderScene() {
  dom.elementsLayer.replaceChildren();
  dom.gizmoLayer.replaceChildren();
  
  // Render all root elements (and their children recursively)
  for (const el of scene.elements) {
    renderElement(el);
  }
  
  // Render gizmo for selected element (only in normal mode)
  if (scene.selectedElement && !state.exportMode) {
    renderGizmo(scene.selectedElement);
  }
  
  // Render axis guide line when dragging on single axis
  if (state.isDraggingGizmo && scene.selectedElement && (state.gizmoAxis === 'x' || state.gizmoAxis === 'y')) {
    renderAxisGuideLine(scene.selectedElement);
  }
  
  // Render export area in export mode
  if (state.exportMode) {
    renderExportArea();
  }
}

function renderElement(element) {
  // Skip rendering if not visible (considering parent visibility)
  if (!element.isVisible()) {
    // Still recurse children (in case they need to be invisible too)
    for (const child of element.children) {
      renderElement(child);
    }
    return;
  }
  
  const pos = element.getWorldPosition();
  const isSelected = scene.selectedElement === element;
  
  const group = createSVGElement('g', {
    'data-element-id': element.id
  });
  
  // Render based on element type
  if (element.type === 'Line') {
    renderLineElement(group, element, isSelected);
  } else if (element.type === 'Transition') {
    renderTransitionElement(group, element, isSelected);
  } else if (element.type === 'Path') {
    renderPathElement(group, element, isSelected);
  } else if (element.type === 'Image') {
    renderImageElement(group, element, isSelected);
  } else {
    renderEmptyElement(group, element, pos, isSelected);
  }
  
  dom.elementsLayer.appendChild(group);
  
  // Render children
  for (const child of element.children) {
    renderElement(child);
  }
}

function renderEmptyElement(group, element, pos, isSelected) {
  const nodeRadius = CONSTANTS.NODE_RADIUS / state.zoom;
  
  // Selection ring
  if (isSelected) {
    const ring = createSVGElement('circle', {
      cx: pos.x,
      cy: pos.y,
      r: nodeRadius * 1.8,
      fill: 'none',
      stroke: '#ff6600',
      'stroke-width': 2 / state.zoom
    });
    group.appendChild(ring);
  }
  
  // Node circle
  const circle = createSVGElement('circle', {
    cx: pos.x,
    cy: pos.y,
    r: nodeRadius,
    fill: isSelected ? '#ff6600' : '#333333',
    stroke: '#ffffff',
    'stroke-width': 2 / state.zoom
  });
  circle.style.cursor = 'pointer';
  group.appendChild(circle);
  
  // Center dot
  const centerDot = createSVGElement('circle', {
    cx: pos.x,
    cy: pos.y,
    r: nodeRadius * 0.3,
    fill: '#ffffff'
  });
  group.appendChild(centerDot);
  
  // Label
  if (isSelected || state.zoom > 0.5) {
    const label = createSVGElement('text', {
      x: pos.x,
      y: pos.y - nodeRadius - 5 / state.zoom,
      'text-anchor': 'middle',
      'font-size': 12 / state.zoom,
      'font-family': 'sans-serif',
      fill: isSelected ? '#ff6600' : '#333333',
      'font-weight': isSelected ? 'bold' : 'normal'
    });
    label.textContent = element.name;
    group.appendChild(label);
  }
  
  // Parent connection line
  if (element.parent) {
    const parentPos = element.parent.getWorldPosition();
    const line = createSVGElement('line', {
      x1: parentPos.x,
      y1: parentPos.y,
      x2: pos.x,
      y2: pos.y,
      stroke: '#666666',
      'stroke-width': 1 / state.zoom,
      'stroke-dasharray': `${4 / state.zoom},${4 / state.zoom}`
    });
    // Insert line before circle so it's behind
    group.insertBefore(line, group.firstChild);
  }
}

function renderImageElement(group, element, isSelected) {
  const pos = element.getWorldPosition();
  const nodeRadius = CONSTANTS.NODE_RADIUS / state.zoom;
  
  // Apply transform to group for rotation/scale
  const transforms = [];
  transforms.push(`translate(${pos.x}, ${pos.y})`);
  if (element.rotation !== 0) {
    transforms.push(`rotate(${element.rotation})`);
  }
  if (element.scaleX !== 1 || element.scaleY !== 1) {
    transforms.push(`scale(${element.scaleX}, ${element.scaleY})`);
  }
  transforms.push(`translate(${-pos.x}, ${-pos.y})`);
  group.setAttribute('transform', transforms.join(' '));
  
  if (element.dataUrl) {
    // Selection outline
    if (isSelected) {
      const outline = createSVGElement('rect', {
        x: pos.x - element.width / 2 - 2 / state.zoom,
        y: pos.y - element.height / 2 - 2 / state.zoom,
        width: element.width + 4 / state.zoom,
        height: element.height + 4 / state.zoom,
        fill: 'none',
        stroke: '#ff6600',
        'stroke-width': 2 / state.zoom,
        'stroke-dasharray': `${6 / state.zoom},${3 / state.zoom}`
      });
      group.appendChild(outline);
    }
    
    // Image
    const image = createSVGElement('image', {
      href: element.dataUrl,
      x: pos.x - element.width / 2,
      y: pos.y - element.height / 2,
      width: element.width,
      height: element.height,
      opacity: element.opacity,
      preserveAspectRatio: 'none'
    });
    image.style.cursor = 'pointer';
    group.appendChild(image);
    
    // Control point at center (only if not locked)
    if (!element.isLocked()) {
      const centerNode = createSVGElement('circle', {
        cx: pos.x,
        cy: pos.y,
        r: nodeRadius,
        fill: isSelected ? '#ff6600' : '#333333',
        stroke: '#ffffff',
        'stroke-width': 2 / state.zoom
      });
      centerNode.style.cursor = 'pointer';
      group.appendChild(centerNode);
    }
  } else {
    // Placeholder for image without data
    const placeholder = createSVGElement('rect', {
      x: pos.x - element.width / 2,
      y: pos.y - element.height / 2,
      width: element.width,
      height: element.height,
      fill: '#cccccc',
      stroke: isSelected ? '#ff6600' : '#999999',
      'stroke-width': 1 / state.zoom
    });
    group.appendChild(placeholder);
  }
  
  // Label
  if (isSelected || state.zoom > 0.5) {
    const label = createSVGElement('text', {
      x: pos.x,
      y: pos.y - element.height / 2 - 5 / state.zoom,
      'text-anchor': 'middle',
      'font-size': 12 / state.zoom,
      'font-family': 'sans-serif',
      fill: isSelected ? '#ff6600' : '#333333',
      'font-weight': isSelected ? 'bold' : 'normal'
    });
    label.textContent = element.name;
    group.appendChild(label);
  }
}

function renderLineElement(group, element, isSelected) {
  const pathData = element.getPathData();
  const worldPoints = element.getWorldPoints();
  const nodeRadius = CONSTANTS.NODE_RADIUS / state.zoom;
  
  // Draw the path
  if (pathData) {
    // All line elements use real mm dimensions (not scaled with zoom)
    const isDot = element.lineType === 'dot';
    const pathAttrs = {
      d: pathData,
      fill: 'none',
      stroke: isSelected ? '#ff6600' : element.color,
      'stroke-width': element.thickness, // Real mm scale
      'stroke-linecap': 'butt' // Flat ends for all lines
    };
    
    // Add dash pattern for dot lines (real mm size)
    if (isDot) {
      pathAttrs['stroke-dasharray'] = `${element.dashLength},${element.spaceLength}`;
    }
    
    const path = createSVGElement('path', pathAttrs);
    group.appendChild(path);
  }
  
  // Draw control point handles (lines connecting control points) - only if not locked
  if (!element.isLocked()) {
    if (element.lineType === 'bezier' && worldPoints.length >= 4) {
    // Start handle line
    const handle1 = createSVGElement('line', {
      x1: worldPoints[0].x, y1: worldPoints[0].y,
      x2: worldPoints[1].x, y2: worldPoints[1].y,
      stroke: '#999999',
      'stroke-width': 1 / state.zoom,
      'stroke-dasharray': `${3 / state.zoom},${3 / state.zoom}`
    });
    group.appendChild(handle1);
    
    // End handle line
    const handle2 = createSVGElement('line', {
      x1: worldPoints[2].x, y1: worldPoints[2].y,
      x2: worldPoints[3].x, y2: worldPoints[3].y,
      stroke: '#999999',
      'stroke-width': 1 / state.zoom,
      'stroke-dasharray': `${3 / state.zoom},${3 / state.zoom}`
    });
    group.appendChild(handle2);
  } else if (element.lineType === 'quadratic' && worldPoints.length >= 3) {
    // Handle lines to control point
    const handle1 = createSVGElement('line', {
      x1: worldPoints[0].x, y1: worldPoints[0].y,
      x2: worldPoints[1].x, y2: worldPoints[1].y,
      stroke: '#999999',
      'stroke-width': 1 / state.zoom,
      'stroke-dasharray': `${3 / state.zoom},${3 / state.zoom}`
    });
    group.appendChild(handle1);
    
    const handle2 = createSVGElement('line', {
      x1: worldPoints[1].x, y1: worldPoints[1].y,
      x2: worldPoints[2].x, y2: worldPoints[2].y,
      stroke: '#999999',
      'stroke-width': 1 / state.zoom,
      'stroke-dasharray': `${3 / state.zoom},${3 / state.zoom}`
    });
    group.appendChild(handle2);
    }
  }
  
  // Draw control points - only if not locked
  if (!element.isLocked()) {
    for (let i = 0; i < worldPoints.length; i++) {
      const pt = worldPoints[i];
      const isEndpoint = (i === 0 || i === worldPoints.length - 1);
      const isPivot = i === element.getPivotPointIndex();
      
      // Control point circle
      const circle = createSVGElement('circle', {
        cx: pt.x,
        cy: pt.y,
        r: isEndpoint ? nodeRadius : nodeRadius * 0.7,
        fill: isSelected ? '#ff6600' : (isPivot ? '#3399ff' : (isEndpoint ? '#333333' : '#666666')),
        stroke: isPivot ? '#ffffff' : '#ffffff',
        'stroke-width': isPivot ? 2 / state.zoom : 1.5 / state.zoom
      });
      circle.style.cursor = 'pointer';
      group.appendChild(circle);
    }
    
    // Draw pivot node at element's world position (for center mode)
    if (element.pivotMode === 'center') {
      const pivotPos = element.getWorldPosition();
      
      // Pivot ring
      const pivotRing = createSVGElement('circle', {
        cx: pivotPos.x,
        cy: pivotPos.y,
        r: nodeRadius * 0.8,
        fill: 'none',
        stroke: isSelected ? '#ff6600' : '#3399ff',
        'stroke-width': 2 / state.zoom
      });
      group.appendChild(pivotRing);
      
      // Pivot center dot
      const pivotDot = createSVGElement('circle', {
        cx: pivotPos.x,
        cy: pivotPos.y,
        r: nodeRadius * 0.3,
        fill: isSelected ? '#ff6600' : '#3399ff'
      });
      group.appendChild(pivotDot);
    }
  }
  
  // Label near pivot point
  const pivotIdx = element.getPivotPointIndex();
  let labelPos;
  if (pivotIdx >= 0) {
    labelPos = worldPoints[pivotIdx];
  } else {
    // Center mode - use element's world position
    labelPos = element.getWorldPosition();
  }
  if (isSelected || state.zoom > 0.5) {
    const label = createSVGElement('text', {
      x: labelPos.x,
      y: labelPos.y - nodeRadius - 5 / state.zoom,
      'text-anchor': 'middle',
      'font-size': 12 / state.zoom,
      'font-family': 'sans-serif',
      fill: isSelected ? '#ff6600' : '#333333',
      'font-weight': isSelected ? 'bold' : 'normal'
    });
    label.textContent = element.name;
    group.appendChild(label);
  }
}

function renderTransitionElement(group, element, isSelected) {
  const pathData = element.getPathData();
  const worldPoints = element.getWorldPoints();
  const nodeRadius = CONSTANTS.NODE_RADIUS / state.zoom;
  const dashPattern = element.getDashPattern();
  
  // Draw the transition path with special dash pattern (fixed world-space thickness)
  if (pathData) {
    const path = createSVGElement('path', {
      d: pathData,
      fill: 'none',
      stroke: isSelected ? '#ff6600' : element.color,
      'stroke-width': element.thickness, // Fixed 10mm thickness in world space
      'stroke-linecap': 'butt',
      'stroke-dasharray': dashPattern // 8mm segments, 1mm gaps
    });
    group.appendChild(path);
  }
  
  // Draw control points - only if not locked
  if (!element.isLocked()) {
    for (let i = 0; i < worldPoints.length; i++) {
      const pt = worldPoints[i];
      const isPivot = i === element.getPivotPointIndex();
      
      const circle = createSVGElement('circle', {
        cx: pt.x,
        cy: pt.y,
        r: nodeRadius,
        fill: isSelected ? '#ff6600' : (isPivot ? '#3399ff' : '#333333'),
        stroke: '#ffffff',
        'stroke-width': isPivot ? 2 / state.zoom : 1.5 / state.zoom
      });
      circle.style.cursor = 'pointer';
      group.appendChild(circle);
    }
    
    // Draw pivot node at element's world position (for center mode)
    if (element.pivotMode === 'center') {
      const pivotPos = element.getWorldPosition();
      
      // Pivot ring
      const pivotRing = createSVGElement('circle', {
        cx: pivotPos.x,
        cy: pivotPos.y,
        r: nodeRadius * 0.8,
        fill: 'none',
        stroke: isSelected ? '#ff6600' : '#3399ff',
        'stroke-width': 2 / state.zoom
      });
      group.appendChild(pivotRing);
      
      // Pivot center dot
      const pivotDot = createSVGElement('circle', {
        cx: pivotPos.x,
        cy: pivotPos.y,
        r: nodeRadius * 0.3,
        fill: isSelected ? '#ff6600' : '#3399ff'
      });
      group.appendChild(pivotDot);
    }
  }
  
  // Label near pivot point
  const pivotIdx = element.getPivotPointIndex();
  let labelPos;
  if (pivotIdx >= 0) {
    labelPos = worldPoints[pivotIdx];
  } else {
    // Center mode - use element's world position
    labelPos = element.getWorldPosition();
  }
  if (isSelected || state.zoom > 0.5) {
    const label = createSVGElement('text', {
      x: labelPos.x,
      y: labelPos.y - nodeRadius - 5 / state.zoom,
      'text-anchor': 'middle',
      'font-size': 12 / state.zoom,
      'font-family': 'sans-serif',
      fill: isSelected ? '#ff6600' : '#333333',
      'font-weight': isSelected ? 'bold' : 'normal'
    });
    label.textContent = element.name;
    group.appendChild(label);
  }
}

function renderPathElement(group, element, isSelected) {
  const pathData = element.getPathData();
  const worldPoints = element.getWorldPoints();
  const nodeRadius = CONSTANTS.NODE_RADIUS / state.zoom;
  const viewMode = trackGenerator.getViewMode();
  
  // Draw track lanes when not in spline mode
  if (viewMode !== 'spline') {
    // Create wrapper object with world coordinates for TrackGenerator
    const pathWrapper = {
      curveType: element.curveType,
      points: worldPoints, // Already in world coords
      segmentID: element.segmentID,
      reversed: element.reversed,
      locationsReversed: element.locationsReversed,
      lanes: element.lanes,
      paddingLanes: element.paddingLanes,
      resetPadding: element.resetPadding,
      addBorders: element.addBorders,
      isSingle: element.isSingle,
      singleType: element.singleType,
      startLocationID: element.startLocationID
    };
    const trackLanes = trackGenerator.generateTrackLanes(pathWrapper);
    if (trackLanes) {
      group.appendChild(trackLanes);
    }
  }
  
  // Draw the spline path (track preview color based on segment ID)
  if (pathData) {
    const hue = (element.segmentID * 137.5) % 360; // Golden angle for color distribution
    const pathColor = isSelected ? '#ff6600' : `hsl(${hue}, 70%, 50%)`;
    const strokeWidth = viewMode === 'spline' ? 3 / state.zoom : 1 / state.zoom;
    
    const path = createSVGElement('path', {
      d: pathData,
      fill: 'none',
      stroke: pathColor,
      'stroke-width': strokeWidth,
      'stroke-linecap': 'round'
    });
    group.appendChild(path);
  }
  
  // Draw control point handles - only if not locked
  if (!element.isLocked()) {
    if (element.curveType === 'bezier' && worldPoints.length >= 4) {
      const handle1 = createSVGElement('line', {
        x1: worldPoints[0].x, y1: worldPoints[0].y,
        x2: worldPoints[1].x, y2: worldPoints[1].y,
        stroke: '#999999',
        'stroke-width': 1 / state.zoom,
        'stroke-dasharray': `${3 / state.zoom},${3 / state.zoom}`
      });
      group.appendChild(handle1);
      
      const handle2 = createSVGElement('line', {
        x1: worldPoints[2].x, y1: worldPoints[2].y,
        x2: worldPoints[3].x, y2: worldPoints[3].y,
        stroke: '#999999',
        'stroke-width': 1 / state.zoom,
        'stroke-dasharray': `${3 / state.zoom},${3 / state.zoom}`
      });
      group.appendChild(handle2);
    } else if (element.curveType === 'quadratic' && worldPoints.length >= 3) {
      const handle1 = createSVGElement('line', {
        x1: worldPoints[0].x, y1: worldPoints[0].y,
        x2: worldPoints[1].x, y2: worldPoints[1].y,
        stroke: '#999999',
        'stroke-width': 1 / state.zoom,
        'stroke-dasharray': `${3 / state.zoom},${3 / state.zoom}`
      });
      group.appendChild(handle1);
      
      const handle2 = createSVGElement('line', {
        x1: worldPoints[1].x, y1: worldPoints[1].y,
        x2: worldPoints[2].x, y2: worldPoints[2].y,
        stroke: '#999999',
        'stroke-width': 1 / state.zoom,
        'stroke-dasharray': `${3 / state.zoom},${3 / state.zoom}`
      });
      group.appendChild(handle2);
    }
  }
  
  // Draw parent node circle and control points - only if not locked
  if (!element.isLocked()) {
    const elementPos = element.getWorldPosition();
    const parentCircle = createSVGElement('circle', {
      cx: elementPos.x,
      cy: elementPos.y,
      r: nodeRadius * 1.2,
      fill: isSelected ? '#ff6600' : '#222222',
      stroke: '#ffffff',
      'stroke-width': 2 / state.zoom
    });
    parentCircle.style.cursor = 'pointer';
    group.appendChild(parentCircle);
    
    // Draw control points
    for (let i = 0; i < worldPoints.length; i++) {
      const pt = worldPoints[i];
      const isEndpoint = (i === 0 || i === worldPoints.length - 1);
      const isPivot = i === element.getPivotPointIndex();
      
      const circle = createSVGElement('circle', {
        cx: pt.x,
        cy: pt.y,
        r: isEndpoint ? nodeRadius : nodeRadius * 0.7,
        fill: isSelected ? '#ff6600' : (isPivot ? '#3399ff' : (isEndpoint ? '#333333' : '#666666')),
        stroke: '#ffffff',
        'stroke-width': isPivot ? 2 / state.zoom : 1.5 / state.zoom
      });
      circle.style.cursor = 'pointer';
      group.appendChild(circle);
    }
  }
  
  // Label with segment ID
  const pivotIdx = element.getPivotPointIndex();
  let labelPos;
  if (pivotIdx >= 0) {
    labelPos = worldPoints[pivotIdx];
  } else {
    // Center mode - use element's world position
    labelPos = element.getWorldPosition();
  }
  if (isSelected || state.zoom > 0.5) {
    const label = createSVGElement('text', {
      x: labelPos.x,
      y: labelPos.y - nodeRadius - 5 / state.zoom,
      'text-anchor': 'middle',
      'font-size': 12 / state.zoom,
      'font-family': 'sans-serif',
      fill: isSelected ? '#ff6600' : '#333333',
      'font-weight': isSelected ? 'bold' : 'normal'
    });
    label.textContent = `${element.name} [ID:${element.segmentID}]`;
    group.appendChild(label);
  }
}

// ============================================
// Gizmo Rendering
// ============================================
function renderGizmo(element) {
  // Determine gizmo position - either on selected control point or element pivot
  let pos;
  const hasControlPoints = (element.type === 'Line' || element.type === 'Transition' || element.type === 'Path') && element.points;
  
  if (hasControlPoints && state.selectedControlPointIndex >= 0 && state.selectedControlPointIndex < element.points.length) {
    // Show gizmo on selected control point
    const worldPoints = element.getWorldPoints();
    pos = { x: worldPoints[state.selectedControlPointIndex].x, y: worldPoints[state.selectedControlPointIndex].y };
  } else {
    // Show gizmo on element pivot
    pos = element.getWorldPosition();
  }
  
  const arrowLength = CONSTANTS.GIZMO_ARROW_LENGTH / state.zoom;
  const arrowHead = CONSTANTS.GIZMO_ARROW_HEAD / state.zoom;
  const strokeWidth = 3 / state.zoom;
  
  const supportsTransform = element.supportsTransform();
  const gizmoGroup = createSVGElement('g', { class: 'gizmo' });
  
  if (state.gizmoMode === 'translate') {
    renderTranslateGizmo(gizmoGroup, pos, arrowLength, arrowHead, strokeWidth);
  } else if (state.gizmoMode === 'rotate' && supportsTransform) {
    renderRotateGizmo(gizmoGroup, pos, arrowLength, arrowHead, strokeWidth);
  } else if (state.gizmoMode === 'scale' && supportsTransform) {
    renderScaleGizmo(gizmoGroup, pos, arrowLength, arrowHead, strokeWidth);
  } else if (!supportsTransform && (state.gizmoMode === 'rotate' || state.gizmoMode === 'scale')) {
    // Show disabled indicator - just a dimmed translate gizmo
    renderTranslateGizmo(gizmoGroup, pos, arrowLength, arrowHead, strokeWidth, true);
  }
  
  dom.gizmoLayer.appendChild(gizmoGroup);
}

function renderTranslateGizmo(group, pos, arrowLength, arrowHead, strokeWidth, dimmed = false) {
  const xColor = dimmed ? '#aa6666' : '#dd3333';
  const yColor = dimmed ? '#66aa66' : '#33aa33';
  const centerColor = dimmed ? '#888888' : '#ffaa00';
  
  // X axis arrow
  const xLine = createSVGElement('line', {
    x1: pos.x, y1: pos.y,
    x2: pos.x + arrowLength, y2: pos.y,
    stroke: xColor,
    'stroke-width': strokeWidth,
    'data-gizmo-axis': 'x'
  });
  group.appendChild(xLine);
  
  const xTip = pos.x + arrowLength;
  const xHead = createSVGElement('polygon', {
    points: `${xTip},${pos.y} ${xTip - arrowHead},${pos.y - arrowHead/2} ${xTip - arrowHead},${pos.y + arrowHead/2}`,
    fill: xColor,
    'data-gizmo-axis': 'x'
  });
  group.appendChild(xHead);
  
  // Y axis arrow
  const yLine = createSVGElement('line', {
    x1: pos.x, y1: pos.y,
    x2: pos.x, y2: pos.y + arrowLength,
    stroke: yColor,
    'stroke-width': strokeWidth,
    'data-gizmo-axis': 'y'
  });
  group.appendChild(yLine);
  
  const yTip = pos.y + arrowLength;
  const yHead = createSVGElement('polygon', {
    points: `${pos.x},${yTip} ${pos.x - arrowHead/2},${yTip - arrowHead} ${pos.x + arrowHead/2},${yTip - arrowHead}`,
    fill: yColor,
    'data-gizmo-axis': 'y'
  });
  group.appendChild(yHead);
  
  // Free drag center square (rendered last to be on top)
  const centerSize = arrowHead * 1.2;
  const centerHandle = createSVGElement('rect', {
    x: pos.x - centerSize / 2,
    y: pos.y - centerSize / 2,
    width: centerSize,
    height: centerSize,
    fill: centerColor,
    stroke: '#ffffff',
    'stroke-width': 2 / state.zoom,
    'data-gizmo-axis': 'xy'
  });
  group.appendChild(centerHandle);
}

function renderRotateGizmo(group, pos, arrowLength, arrowHead, strokeWidth) {
  const ring = createSVGElement('circle', {
    cx: pos.x, cy: pos.y,
    r: arrowLength * 0.8,
    fill: 'none',
    stroke: '#3399ff',
    'stroke-width': strokeWidth,
    'stroke-dasharray': `${10 / state.zoom},${5 / state.zoom}`,
    'data-gizmo-axis': 'ring'
  });
  group.appendChild(ring);
  
  const handleAngle = -Math.PI / 4;
  const handleX = pos.x + Math.cos(handleAngle) * arrowLength * 0.8;
  const handleY = pos.y + Math.sin(handleAngle) * arrowLength * 0.8;
  
  const handle = createSVGElement('circle', {
    cx: handleX, cy: handleY,
    r: arrowHead * 0.6,
    fill: '#3399ff',
    stroke: '#ffffff',
    'stroke-width': 2 / state.zoom,
    'data-gizmo-axis': 'ring'
  });
  group.appendChild(handle);
}

function renderScaleGizmo(group, pos, arrowLength, arrowHead, strokeWidth) {
  const handleSize = arrowHead * 0.8;
  
  // X axis
  const xLine = createSVGElement('line', {
    x1: pos.x, y1: pos.y,
    x2: pos.x + arrowLength, y2: pos.y,
    stroke: '#dd3333',
    'stroke-width': strokeWidth,
    'data-gizmo-axis': 'x'
  });
  group.appendChild(xLine);
  
  const xHandle = createSVGElement('rect', {
    x: pos.x + arrowLength - handleSize/2,
    y: pos.y - handleSize/2,
    width: handleSize, height: handleSize,
    fill: '#dd3333',
    'data-gizmo-axis': 'x'
  });
  group.appendChild(xHandle);
  
  // Y axis
  const yLine = createSVGElement('line', {
    x1: pos.x, y1: pos.y,
    x2: pos.x, y2: pos.y + arrowLength,
    stroke: '#33aa33',
    'stroke-width': strokeWidth,
    'data-gizmo-axis': 'y'
  });
  group.appendChild(yLine);
  
  const yHandle = createSVGElement('rect', {
    x: pos.x - handleSize/2,
    y: pos.y + arrowLength - handleSize/2,
    width: handleSize, height: handleSize,
    fill: '#33aa33',
    'data-gizmo-axis': 'y'
  });
  group.appendChild(yHandle);
  
  // Center handle (uniform scale)
  const centerHandle = createSVGElement('rect', {
    x: pos.x - handleSize * 0.6,
    y: pos.y - handleSize * 0.6,
    width: handleSize * 1.2, height: handleSize * 1.2,
    fill: '#ffaa00',
    stroke: '#ffffff',
    'stroke-width': 2 / state.zoom,
    'data-gizmo-axis': 'xy'
  });
  group.appendChild(centerHandle);
}

// ============================================
// Axis Guide Line
// ============================================
function renderAxisGuideLine(element) {
  const pos = element.getWorldPosition();
  const guideLength = 10000; // Long line extending in both directions
  const strokeWidth = 1 / state.zoom;
  
  const isXAxis = state.gizmoAxis === 'x';
  const color = isXAxis ? '#dd3333' : '#33aa33';
  const opacity = 0.5;
  
  const guideLine = createSVGElement('line', {
    x1: isXAxis ? pos.x - guideLength : pos.x,
    y1: isXAxis ? pos.y : pos.y - guideLength,
    x2: isXAxis ? pos.x + guideLength : pos.x,
    y2: isXAxis ? pos.y : pos.y + guideLength,
    stroke: color,
    'stroke-width': strokeWidth,
    'stroke-dasharray': `${4 / state.zoom},${4 / state.zoom}`,
    opacity: opacity
  });
  
  dom.gizmoLayer.appendChild(guideLine);
}

// ============================================
// Export Area Rendering
// ============================================
function renderExportArea() {
  const area = state.exportArea;
  const handleSize = 8 / state.zoom;
  
  // Main export area rectangle
  const rect = createSVGElement('rect', {
    x: area.x,
    y: area.y,
    width: area.width,
    height: area.height,
    class: 'export-area-rect',
    'stroke-width': 2 / state.zoom
  });
  dom.gizmoLayer.appendChild(rect);
  
  // Corner and edge resize handles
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
    const handle = createSVGElement('rect', {
      x: h.x - handleSize / 2,
      y: h.y - handleSize / 2,
      width: handleSize,
      height: handleSize,
      class: 'export-area-handle ' + h.id,
      'data-handle': h.id,
      'stroke-width': 1 / state.zoom
    });
    dom.gizmoLayer.appendChild(handle);
  }
  
  // Dimension labels
  const fontSize = 12 / state.zoom;
  const labelOffset = 16 / state.zoom;
  
  // Width label (bottom)
  const widthLabel = createSVGElement('text', {
    x: area.x + area.width / 2,
    y: area.y + area.height + labelOffset + fontSize,
    class: 'export-area-dimension',
    'font-size': fontSize
  });
  widthLabel.textContent = `${Math.round(area.width)} mm`;
  dom.gizmoLayer.appendChild(widthLabel);
  
  // Height label (right side, rotated)
  const heightLabel = createSVGElement('text', {
    x: area.x + area.width + labelOffset,
    y: area.y + area.height / 2,
    class: 'export-area-dimension',
    'font-size': fontSize,
    'dominant-baseline': 'middle'
  });
  heightLabel.textContent = `${Math.round(area.height)} mm`;
  dom.gizmoLayer.appendChild(heightLabel);
}

// ============================================
// Hierarchy Panel Rendering
// ============================================
function updateHierarchy() {
  const tree = dom.hierarchyTree;
  
  if (scene.elements.length === 0) {
    tree.innerHTML = '<div class="hierarchy-empty">No elements in scene<br><small>Drop here to unparent</small></div>';
  } else {
    tree.innerHTML = '';
    
    for (const el of scene.elements) {
      renderHierarchyItem(el, tree, 0);
    }
  }
}

// Setup once during initialization
function setupHierarchyTreeDropZone() {
  const tree = dom.hierarchyTree;
  
  // Add drop zone for the tree background (unparent to root)
  tree.addEventListener('dragover', (e) => {
    if (!state.hierarchyDragElement) return;
    
    // Only handle if dropping on tree background, not on an item
    if (e.target === tree || e.target.classList.contains('hierarchy-empty')) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      tree.classList.add('drop-root');
    }
  });
  
  tree.addEventListener('dragleave', (e) => {
    if (!tree.contains(e.relatedTarget) || e.relatedTarget?.classList.contains('hierarchy-item')) {
      tree.classList.remove('drop-root');
    }
  });
  
  tree.addEventListener('drop', (e) => {
    if (!state.hierarchyDragElement) return;
    
    // Only handle if dropping on tree background
    if (e.target === tree || e.target.classList.contains('hierarchy-empty')) {
      e.preventDefault();
      
      undoHistory.saveState('unparent');
      scene.reparentElement(state.hierarchyDragElement, null);
      
      tree.classList.remove('drop-root');
      clearHierarchyDropIndicators();
      updateHierarchy();
      updateInspector();
      updateGizmoButtons();
      renderScene();
    }
  });
}

function renderHierarchyItem(element, container, depth) {
  const isSelected = scene.selectedElement === element;
  const isHidden = element.visible === false;
  
  const item = createElement('div', {
    className: 'hierarchy-item' + (isSelected ? ' selected' : '') + (isHidden ? ' is-hidden' : ''),
    'data-element-id': element.id,
    draggable: 'true',
    style: { paddingLeft: (8 + depth * 16) + 'px' }
  });
  
  // Expand toggle
  const expand = createElement('span', {
    className: 'hierarchy-expand',
    textContent: element.children.length > 0 ? (element.expanded ? '▼' : '▶') : ''
  });
  if (element.children.length > 0) {
    expand.addEventListener('click', (e) => {
      e.stopPropagation();
      element.expanded = !element.expanded;
      updateHierarchy();
    });
  }
  item.appendChild(expand);
  
  // Icon
  const icon = createElement('span', {
    className: 'hierarchy-icon',
    textContent: getElementIcon(element.type, element)
  });
  item.appendChild(icon);
  
  // Name
  const name = createElement('span', {
    className: 'hierarchy-name',
    textContent: element.name
  });
  item.appendChild(name);
  
  // Selection handler
  item.addEventListener('click', (e) => {
    if (e.target === expand) return;
    scene.selectElement(element);
    updateHierarchy();
    updateInspector();
    updateGizmoButtons();
    renderScene();
  });
  
  // Right-click context menu
  item.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    e.stopPropagation();
    scene.selectElement(element);
    showHierarchyContextMenu(e.clientX, e.clientY, element);
    updateHierarchy();
    updateInspector();
    renderScene();
  });
  
  // Drag events for parenting
  item.addEventListener('dragstart', (e) => {
    state.hierarchyDragElement = element;
    e.dataTransfer.effectAllowed = 'copyMove';
    item.classList.add('dragging');
  });
  
  item.addEventListener('dragend', (e) => {
    // Delay clearing so drop events on other elements fire first
    setTimeout(() => {
      state.hierarchyDragElement = null;
    }, 100);
    item.classList.remove('dragging');
    clearHierarchyDropIndicators();
  });
  
  item.addEventListener('dragover', (e) => {
    if (!state.hierarchyDragElement || state.hierarchyDragElement === element) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    
    const rect = item.getBoundingClientRect();
    const y = e.clientY - rect.top;
    const height = rect.height;
    
    clearHierarchyDropIndicators();
    
    if (y < height * 0.25) {
      state.hierarchyDropPosition = 'before';
      item.classList.add('drop-before');
    } else if (y > height * 0.75) {
      state.hierarchyDropPosition = 'after';
      item.classList.add('drop-after');
    } else {
      state.hierarchyDropPosition = 'inside';
      item.classList.add('drop-inside');
    }
    state.hierarchyDropTarget = element;
  });
  
  item.addEventListener('dragleave', (e) => {
    if (!item.contains(e.relatedTarget)) {
      item.classList.remove('drop-before', 'drop-inside', 'drop-after');
    }
  });
  
  item.addEventListener('drop', (e) => {
    e.preventDefault();
    if (!state.hierarchyDragElement || state.hierarchyDragElement === element) return;
    
    // Save state for undo before reparenting
    undoHistory.saveState('reparent');
    
    const dragEl = state.hierarchyDragElement;
    const dropEl = element;
    
    if (state.hierarchyDropPosition === 'inside') {
      scene.reparentElement(dragEl, dropEl);
      dropEl.expanded = true;
    } else if (state.hierarchyDropPosition === 'before') {
      const parent = dropEl.parent;
      scene.reparentElement(dragEl, parent, dropEl);
    } else if (state.hierarchyDropPosition === 'after') {
      const parent = dropEl.parent;
      const siblings = parent ? parent.children : scene.elements;
      const index = siblings.indexOf(dropEl);
      const nextSibling = siblings[index + 1] || null;
      scene.reparentElement(dragEl, parent, nextSibling);
    }
    
    clearHierarchyDropIndicators();
    updateHierarchy();
    updateInspector();
    updateGizmoButtons();
    renderScene();
  });
  
  container.appendChild(item);
  
  // Render children if expanded
  if (element.children.length > 0 && element.expanded) {
    const childContainer = createElement('div', { className: 'hierarchy-children' });
    for (const child of element.children) {
      renderHierarchyItem(child, childContainer, depth + 1);
    }
    container.appendChild(childContainer);
  }
}

function clearHierarchyDropIndicators() {
  document.querySelectorAll('.hierarchy-item').forEach(item => {
    item.classList.remove('drop-before', 'drop-inside', 'drop-after');
  });
}

// ============================================
// Hierarchy Context Menu
// ============================================
let activeContextMenu = null;

function showHierarchyContextMenu(x, y, element) {
  // Remove any existing context menu
  hideContextMenu();
  
  const menu = createElement('div', {
    className: 'context-menu',
    style: {
      left: x + 'px',
      top: y + 'px'
    }
  });
  
  // Duplicate option
  const duplicateBtn = createElement('button', {
    className: 'context-menu-item',
    textContent: 'Duplicate'
  });
  duplicateBtn.addEventListener('click', () => {
    duplicateElement(element);
    hideContextMenu();
  });
  menu.appendChild(duplicateBtn);
  
  // Delete option
  const deleteBtn = createElement('button', {
    className: 'context-menu-item context-menu-danger',
    textContent: 'Delete'
  });
  deleteBtn.addEventListener('click', () => {
    undoHistory.saveState('delete');
    scene.removeElement(element);
    renderScene();
    updateHierarchy();
    updateInspector();
    updateGizmoButtons();
    hideContextMenu();
  });
  menu.appendChild(deleteBtn);
  
  document.body.appendChild(menu);
  activeContextMenu = menu;
  
  // Close on click outside
  setTimeout(() => {
    document.addEventListener('click', hideContextMenu, { once: true });
    document.addEventListener('contextmenu', hideContextMenu, { once: true });
  }, 0);
}

function hideContextMenu() {
  if (activeContextMenu) {
    activeContextMenu.remove();
    activeContextMenu = null;
  }
}

function duplicateElement(element) {
  // Serialize and deserialize with new IDs
  const data = serializeElement(element);
  
  const regenerateIds = (obj) => {
    obj.id = generateUUID();
    if (obj.pivot) obj.pivot.id = generateUUID();
    if (obj.points) {
      obj.points.forEach(p => p.id = generateUUID());
    }
    if (obj.children) {
      obj.children.forEach(regenerateIds);
    }
  };
  
  regenerateIds(data);
  data.name = element.name + ' (copy)';
  
  const newElement = deserializeElement(data, element.parent);
  
  // Add to scene at same level as original
  undoHistory.saveState('duplicate');
  
  if (element.parent) {
    const idx = element.parent.children.indexOf(element);
    element.parent.children.splice(idx + 1, 0, newElement);
  } else {
    const idx = scene.elements.indexOf(element);
    scene.elements.splice(idx + 1, 0, newElement);
  }
  
  scene.selectElement(newElement);
  
  renderScene();
  updateHierarchy();
  updateInspector();
  updateGizmoButtons();
}

function getElementIcon(type, element = null) {
  switch (type) {
    case 'Empty': return '○';
    case 'Line':
      if (element?.lineType === 'bezier') return '⌒';
      if (element?.lineType === 'quadratic') return '∪';
      return '─';  // linear
    case 'Transition': return '▬';
    case 'Path':
      // Single paths use different icons with brackets
      if (element?.isSingle) {
        if (element?.curveType === 'bezier') return '[⌒]';
        if (element?.curveType === 'quadratic') return '[∪]';
        return '[─]';  // linear
      }
      if (element?.curveType === 'bezier') return '⟨⌒⟩';
      if (element?.curveType === 'quadratic') return '⟨∪⟩';
      return '⟨─⟩';  // linear
    default: return '◇';
  }
}

// ============================================
// Inspector Panel Rendering
// ============================================
function updateInspector() {
  const content = dom.inspectorContent;
  
  if (!scene.selectedElement) {
    content.innerHTML = '<div class="inspector-empty">No element selected</div>';
    return;
  }
  
  const el = scene.selectedElement;
  
  // Build type-specific sections
  let typeSection = '';
  
  if (el.type === 'Line') {
    const arcLength = el.getArcLength();
    const pivotOptions = `
      <option value="start" ${el.pivotMode === 'start' ? 'selected' : ''}>Start</option>
      <option value="center" ${el.pivotMode === 'center' ? 'selected' : ''}>Center</option>
      <option value="end" ${el.pivotMode === 'end' ? 'selected' : ''}>End</option>
    `;
    
    typeSection = `
    <div class="inspector-group">
      <div class="inspector-group-header">Line Properties</div>
      
      <div class="inspector-row">
        <span class="inspector-label">Curve Type</span>
        <div class="inspector-value">
          <select id="inspector-line-type">
            <option value="linear" ${el.lineType === 'linear' ? 'selected' : ''}>Linear</option>
            <option value="bezier" ${el.lineType === 'bezier' ? 'selected' : ''}>Bezier</option>
            <option value="quadratic" ${el.lineType === 'quadratic' ? 'selected' : ''}>Quadratic</option>
            <option value="dot" ${el.lineType === 'dot' ? 'selected' : ''}>Dot</option>
          </select>
        </div>
      </div>
      
      <div class="inspector-row">
        <span class="inspector-label">Pivot Mode</span>
        <div class="inspector-value">
          <select id="inspector-pivot">${pivotOptions}</select>
        </div>
      </div>
      
      <div class="inspector-row">
        <span class="inspector-label">Thickness</span>
        <div class="inspector-value">
          <input type="number" id="inspector-thickness" value="${el.thickness}" step="0.5" min="0.1"> mm
        </div>
      </div>
      
      <div class="inspector-row">
        <span class="inspector-label">Color</span>
        <div class="inspector-value">
          <input type="color" id="inspector-color" value="${el.color}">
        </div>
      </div>
      
      ${el.lineType === 'dot' ? `
      <div class="inspector-row">
        <span class="inspector-label">Dash Length</span>
        <div class="inspector-value">
          <input type="number" id="inspector-dash-length" value="${el.dashLength}" step="0.5" min="0.1"> mm
        </div>
      </div>
      
      <div class="inspector-row">
        <span class="inspector-label">Space Length</span>
        <div class="inspector-value">
          <input type="number" id="inspector-space-length" value="${el.spaceLength}" step="0.5" min="0.1"> mm
        </div>
      </div>
      ` : ''}
      
      <div class="inspector-row">
        <span class="inspector-label">Arc Length</span>
        <div class="inspector-value">${arcLength.toFixed(1)} mm</div>
      </div>
    </div>
    
    <div class="inspector-group">
      <div class="inspector-group-header">Control Points</div>
      ${el.points.map((pt, i) => `
      <div class="inspector-row">
        <span class="inspector-label">Point ${i + 1}</span>
        <div class="inspector-value inspector-multi">
          <div class="inspector-multi-item">
            <label>X</label>
            <input type="number" class="inspector-point-x" data-index="${i}" value="${pt.x}" step="1">
          </div>
          <div class="inspector-multi-item">
            <label>Y</label>
            <input type="number" class="inspector-point-y" data-index="${i}" value="${pt.y}" step="1">
          </div>
        </div>
      </div>
      `).join('')}
    </div>`;
  } else if (el.type === 'Transition') {
    const length = el.getLength();
    const pivotOptions = `
      <option value="start" ${el.pivotMode === 'start' ? 'selected' : ''}>Start</option>
      <option value="center" ${el.pivotMode === 'center' ? 'selected' : ''}>Center</option>
      <option value="end" ${el.pivotMode === 'end' ? 'selected' : ''}>End</option>
    `;
    
    typeSection = `
    <div class="inspector-group">
      <div class="inspector-group-header">Transition Properties</div>
      
      <div class="inspector-row">
        <span class="inspector-label">Pivot Mode</span>
        <div class="inspector-value">
          <select id="inspector-pivot">${pivotOptions}</select>
        </div>
      </div>
      
      <div class="inspector-row">
        <span class="inspector-label">Thickness</span>
        <div class="inspector-value">${el.thickness} mm (fixed)</div>
      </div>
      
      <div class="inspector-row">
        <span class="inspector-label">Length</span>
        <div class="inspector-value">${length.toFixed(1)} mm</div>
      </div>
      
      <div class="inspector-row">
        <span class="inspector-label">Pattern</span>
        <div class="inspector-value inspector-small">10mm blocks at start/end</div>
      </div>
    </div>
    
    <div class="inspector-group">
      <div class="inspector-group-header">Control Points</div>
      ${el.points.map((pt, i) => `
      <div class="inspector-row">
        <span class="inspector-label">${i === 0 ? 'Start' : 'End'}</span>
        <div class="inspector-value inspector-multi">
          <div class="inspector-multi-item">
            <label>X</label>
            <input type="number" class="inspector-point-x" data-index="${i}" value="${pt.x}" step="1">
          </div>
          <div class="inspector-multi-item">
            <label>Y</label>
            <input type="number" class="inspector-point-y" data-index="${i}" value="${pt.y}" step="1">
          </div>
        </div>
      </div>
      `).join('')}
    </div>`;
  } else if (el.type === 'Path') {
    const arcLength = el.getArcLength();
    const pivotOptions = `
      <option value="start" ${el.pivotMode === 'start' ? 'selected' : ''}>Start</option>
      <option value="center" ${el.pivotMode === 'center' ? 'selected' : ''}>Center</option>
      <option value="end" ${el.pivotMode === 'end' ? 'selected' : ''}>End</option>
    `;
    
    // Single paths have simplified inspector - just a single line with encoding options
    if (el.isSingle) {
      typeSection = `
      <div class="inspector-group">
        <div class="inspector-group-header">Single Path Properties</div>
        
        <div class="inspector-row">
          <span class="inspector-label">Segment ID</span>
          <div class="inspector-value">
            <input type="number" id="inspector-segment-id" value="${el.segmentID}" min="0" max="127" step="1">
          </div>
        </div>
        
        <div class="inspector-row">
          <span class="inspector-label">Start Loc. ID</span>
          <div class="inspector-value">
            <input type="number" id="inspector-start-loc-id" value="${el.startLocationID}" min="0" step="1">
          </div>
        </div>
        
        <div class="inspector-row">
          <span class="inspector-label">Type</span>
          <div class="inspector-value">
            <select id="inspector-single-type">
              <option value="encoded" ${el.singleType === 'encoded' ? 'selected' : ''}>Encoded</option>
              <option value="upper-padding" ${el.singleType === 'upper-padding' ? 'selected' : ''}>Upper Padding</option>
              <option value="lower-padding" ${el.singleType === 'lower-padding' ? 'selected' : ''}>Lower Padding</option>
            </select>
          </div>
        </div>
        
        <div class="inspector-row">
          <span class="inspector-label">Curve Type</span>
          <div class="inspector-value">
            <select id="inspector-curve-type">
              <option value="linear" ${el.curveType === 'linear' ? 'selected' : ''}>Linear</option>
              <option value="bezier" ${el.curveType === 'bezier' ? 'selected' : ''}>Bezier</option>
              <option value="quadratic" ${el.curveType === 'quadratic' ? 'selected' : ''}>Quadratic</option>
            </select>
          </div>
        </div>
        
        <div class="inspector-row">
          <span class="inspector-label">Pivot Mode</span>
          <div class="inspector-value">
            <select id="inspector-pivot">${pivotOptions}</select>
          </div>
        </div>
        
        <div class="inspector-row">
          <span class="inspector-label">Arc Length</span>
          <div class="inspector-value">${arcLength.toFixed(1)} mm</div>
        </div>
      </div>
      
      <div class="inspector-group">
        <div class="inspector-group-header">Control Points</div>
        ${el.points.map((pt, i) => `
        <div class="inspector-row">
          <span class="inspector-label">Point ${i + 1}</span>
          <div class="inspector-value inspector-multi">
            <div class="inspector-multi-item">
              <label>X</label>
              <input type="number" class="inspector-point-x" data-index="${i}" value="${pt.x}" step="1">
            </div>
            <div class="inspector-multi-item">
              <label>Y</label>
              <input type="number" class="inspector-point-y" data-index="${i}" value="${pt.y}" step="1">
            </div>
          </div>
        </div>
        `).join('')}
      </div>`;
    } else {
      // Regular path with full encoding options
      const maxLocations = el.getMaxLocations();
      
      typeSection = `
      <div class="inspector-group">
        <div class="inspector-group-header">Path Properties</div>
        
        <div class="inspector-row">
          <span class="inspector-label">Segment ID</span>
          <div class="inspector-value">
            <input type="number" id="inspector-segment-id" value="${el.segmentID}" min="0" max="127" step="1">
          </div>
        </div>
        
        <div class="inspector-row">
          <span class="inspector-label">Curve Type</span>
          <div class="inspector-value">
            <select id="inspector-curve-type">
              <option value="linear" ${el.curveType === 'linear' ? 'selected' : ''}>Linear</option>
              <option value="bezier" ${el.curveType === 'bezier' ? 'selected' : ''}>Bezier</option>
              <option value="quadratic" ${el.curveType === 'quadratic' ? 'selected' : ''}>Quadratic</option>
            </select>
          </div>
        </div>
        
        <div class="inspector-row">
          <span class="inspector-label">Pivot Mode</span>
          <div class="inspector-value">
            <select id="inspector-pivot">${pivotOptions}</select>
          </div>
        </div>
        
        <div class="inspector-row">
          <span class="inspector-label">Arc Length</span>
          <div class="inspector-value">${arcLength.toFixed(1)} mm</div>
        </div>
        
        <div class="inspector-row">
          <span class="inspector-label">Max Locations</span>
          <div class="inspector-value">${maxLocations}</div>
        </div>
      </div>
      
      <div class="inspector-group">
        <div class="inspector-group-header">Encoding</div>
        
        <div class="inspector-row">
          <span class="inspector-label">Reversed</span>
          <div class="inspector-value inspector-checkbox">
            <input type="checkbox" id="inspector-reversed" ${el.reversed ? 'checked' : ''}>
          </div>
        </div>
        
        <div class="inspector-row">
          <span class="inspector-label">Loc. Reversed</span>
          <div class="inspector-value inspector-checkbox">
            <input type="checkbox" id="inspector-loc-reversed" ${el.locationsReversed ? 'checked' : ''}>
          </div>
        </div>
        
        <div class="inspector-row">
          <span class="inspector-label">Lanes</span>
          <div class="inspector-value">
            <input type="number" id="inspector-lanes" value="${el.lanes}" min="1" max="32" step="1">
          </div>
        </div>
        
        <div class="inspector-row">
          <span class="inspector-label">Padding Lanes</span>
          <div class="inspector-value">
            <input type="number" id="inspector-padding-lanes" value="${el.paddingLanes}" min="0" max="8" step="1">
          </div>
        </div>
        
        <div class="inspector-row">
          <span class="inspector-label">Reset Padding</span>
          <div class="inspector-value">
            <input type="number" id="inspector-reset-padding" value="${el.resetPadding}" min="0" max="10" step="1">
          </div>
        </div>
        
        <div class="inspector-row">
          <span class="inspector-label">Add Borders</span>
          <div class="inspector-value inspector-checkbox">
            <input type="checkbox" id="inspector-add-borders" ${el.addBorders ? 'checked' : ''}>
          </div>
        </div>
      </div>
      
      <div class="inspector-group">
        <div class="inspector-group-header">Control Points</div>
        ${el.points.map((pt, i) => `
        <div class="inspector-row">
          <span class="inspector-label">Point ${i + 1}</span>
          <div class="inspector-value inspector-multi">
            <div class="inspector-multi-item">
              <label>X</label>
              <input type="number" class="inspector-point-x" data-index="${i}" value="${pt.x}" step="1">
            </div>
            <div class="inspector-multi-item">
              <label>Y</label>
              <input type="number" class="inspector-point-y" data-index="${i}" value="${pt.y}" step="1">
            </div>
          </div>
        </div>
        `).join('')}
      </div>`;
    }
  } else if (el.type === 'Image') {
    typeSection = `
    <div class="inspector-group">
      <div class="inspector-group-header">Image Properties</div>
      
      <div class="inspector-row">
        <span class="inspector-label">Width</span>
        <div class="inspector-value">
          <input type="number" id="inspector-image-width" value="${el.width}" step="1" min="1"> mm
        </div>
      </div>
      
      <div class="inspector-row">
        <span class="inspector-label">Height</span>
        <div class="inspector-value">
          <input type="number" id="inspector-image-height" value="${el.height}" step="1" min="1"> mm
        </div>
      </div>
      
      <div class="inspector-row">
        <span class="inspector-label">Opacity</span>
        <div class="inspector-value">
          <input type="range" id="inspector-image-opacity" value="${el.opacity}" step="0.05" min="0" max="1">
          <span id="inspector-opacity-value">${(el.opacity * 100).toFixed(0)}%</span>
        </div>
      </div>
      
      <div class="inspector-row">
        <span class="inspector-label">Rotation</span>
        <div class="inspector-value">
          <input type="number" id="inspector-image-rotation" value="${el.rotation}" step="1"> °
        </div>
      </div>
      
      <div class="inspector-row">
        <span class="inspector-label">Scale</span>
        <div class="inspector-value inspector-multi">
          <div class="inspector-multi-item">
            <label>X</label>
            <input type="number" id="inspector-image-scale-x" value="${el.scaleX}" step="0.1" min="0.1">
          </div>
          <div class="inspector-multi-item">
            <label>Y</label>
            <input type="number" id="inspector-image-scale-y" value="${el.scaleY}" step="0.1" min="0.1">
          </div>
        </div>
      </div>
    </div>`;
  }
  
  content.innerHTML = `
    <div class="inspector-group">
      <div class="inspector-group-header">${el.type} Element</div>
      
      <div class="inspector-row">
        <span class="inspector-label">Name</span>
        <div class="inspector-value">
          <input type="text" id="inspector-name" value="${el.name}">
        </div>
      </div>
      
      <div class="inspector-row">
        <span class="inspector-label">UUID</span>
        <div class="inspector-value inspector-uuid">${el.id.substring(0, 8)}...</div>
      </div>
      
      ${el.parent ? `
      <div class="inspector-row">
        <span class="inspector-label">Parent</span>
        <div class="inspector-value inspector-parent">${el.parent.name}</div>
      </div>
      ` : ''}
      
      <div class="inspector-row">
        <span class="inspector-label">Children</span>
        <div class="inspector-value">${el.children.length}</div>
      </div>
    </div>
    
    <div class="inspector-group">
      <div class="inspector-group-header">Transform</div>
      
      <div class="inspector-row">
        <span class="inspector-label">Position</span>
        <div class="inspector-value inspector-multi">
          <div class="inspector-multi-item">
            <label>X</label>
            <input type="number" id="inspector-pos-x" value="${el.pivot.x}" step="1">
          </div>
          <div class="inspector-multi-item">
            <label>Y</label>
            <input type="number" id="inspector-pos-y" value="${el.pivot.y}" step="1">
          </div>
        </div>
      </div>
      
      ${(el.type === 'Line' || el.type === 'Transition' || el.type === 'Path') ? `
      <div class="inspector-row">
        <span class="inspector-label">Flip</span>
        <div class="inspector-value inspector-button-row">
          <button id="inspector-flip-x" class="inspector-btn" title="Flip control points horizontally">X</button>
          <button id="inspector-flip-y" class="inspector-btn" title="Flip control points vertically">Y</button>
        </div>
      </div>
      
      <div class="inspector-row">
        <span class="inspector-label">Flip + Parent</span>
        <div class="inspector-value inspector-button-row">
          <button id="inspector-flip-parent-x" class="inspector-btn" title="Flip across parent horizontally">X</button>
          <button id="inspector-flip-parent-y" class="inspector-btn" title="Flip across parent vertically">Y</button>
        </div>
      </div>
      ` : ''}
    </div>
    
    ${typeSection}
    
    <div class="inspector-group">
      <div class="inspector-group-header">Visibility</div>
      
      <div class="inspector-row">
        <span class="inspector-label">Visible</span>
        <div class="inspector-value inspector-checkbox">
          <input type="checkbox" id="inspector-visible" ${el.visible ? 'checked' : ''}>
        </div>
      </div>
      
      <div class="inspector-row">
        <span class="inspector-label">Locked</span>
        <div class="inspector-value inspector-checkbox">
          <input type="checkbox" id="inspector-locked" ${el.locked ? 'checked' : ''}>
        </div>
      </div>
    </div>
    
    <div class="inspector-actions">
      <button id="inspector-delete" class="inspector-delete-btn">Delete Element</button>
    </div>
  `;
  
  // Event listeners - Common
  document.getElementById('inspector-name')?.addEventListener('change', (e) => {
    el.name = e.target.value;
    updateHierarchy();
    renderScene();
  });
  
  document.getElementById('inspector-pos-x')?.addEventListener('change', (e) => {
    el.setPosition(parseFloat(e.target.value) || 0, el.pivot.y);
    renderScene();
  });
  
  document.getElementById('inspector-pos-y')?.addEventListener('change', (e) => {
    el.setPosition(el.pivot.x, parseFloat(e.target.value) || 0);
    renderScene();
  });
  
  // Flip buttons (for Line, Transition, Path)
  document.getElementById('inspector-flip-x')?.addEventListener('click', () => {
    undoHistory.saveState('flip X');
    flipElementControlPoints(el, 'x');
    renderScene();
    updateInspector();
  });
  
  document.getElementById('inspector-flip-y')?.addEventListener('click', () => {
    undoHistory.saveState('flip Y');
    flipElementControlPoints(el, 'y');
    renderScene();
    updateInspector();
  });
  
  document.getElementById('inspector-flip-parent-x')?.addEventListener('click', () => {
    undoHistory.saveState('flip across parent X');
    flipElementAcrossParent(el, 'x');
    renderScene();
    updateInspector();
  });
  
  document.getElementById('inspector-flip-parent-y')?.addEventListener('click', () => {
    undoHistory.saveState('flip across parent Y');
    flipElementAcrossParent(el, 'y');
    renderScene();
    updateInspector();
  });
  
  document.getElementById('inspector-visible')?.addEventListener('change', (e) => {
    el.visible = e.target.checked;
    renderScene();
  });
  
  document.getElementById('inspector-locked')?.addEventListener('change', (e) => {
    el.locked = e.target.checked;
    renderScene();
  });
  
  document.getElementById('inspector-delete')?.addEventListener('click', () => {
    undoHistory.saveState('delete');
    scene.removeElement(el);
    renderScene();
    updateHierarchy();
    updateInspector();
    updateGizmoButtons();
  });
  
  // Pivot dropdown (for Line, Transition, Path)
  document.getElementById('inspector-pivot')?.addEventListener('change', (e) => {
    const newPivotMode = e.target.value;
    
    // Use setPivotMode if available (properly updates positions)
    if (el.setPivotMode) {
      el.setPivotMode(newPivotMode);
    } else {
      el.pivotMode = newPivotMode;
    }
    
    renderScene();
    updateInspector();
  });
  
  // Event listeners - Line specific
  if (el.type === 'Line') {
    document.getElementById('inspector-line-type')?.addEventListener('change', (e) => {
      undoHistory.saveState('change type');
      const newType = e.target.value;
      const oldType = el.lineType;
      el.lineType = newType;
      el.points = el.createDefaultPoints(newType);
      el.pivotPoint = 0;
      
      // Update color when switching to/from dot type
      if (newType === 'dot' && oldType !== 'dot') {
        el.color = '#00ffff'; // cyan for dot
      } else if (newType !== 'dot' && oldType === 'dot') {
        el.color = '#000000'; // black for non-dot
      }
      
      renderScene();
      updateInspector();
      updateHierarchy();
    });
    
    document.getElementById('inspector-thickness')?.addEventListener('change', (e) => {
      el.thickness = Math.max(0.1, parseFloat(e.target.value) || 1);
      renderScene();
    });
    
    document.getElementById('inspector-color')?.addEventListener('change', (e) => {
      el.color = e.target.value;
      renderScene();
    });
    
    document.getElementById('inspector-dash-length')?.addEventListener('change', (e) => {
      el.dashLength = Math.max(0.1, parseFloat(e.target.value) || 1);
      renderScene();
    });
    
    document.getElementById('inspector-space-length')?.addEventListener('change', (e) => {
      el.spaceLength = Math.max(0.1, parseFloat(e.target.value) || 8);
      renderScene();
    });
  }
  
  // Event listeners - Path specific
  if (el.type === 'Path') {
    document.getElementById('inspector-segment-id')?.addEventListener('change', (e) => {
      el.segmentID = clamp(parseInt(e.target.value) || 0, 0, 127);
      renderScene();
      updateHierarchy();
    });
    
    document.getElementById('inspector-curve-type')?.addEventListener('change', (e) => {
      undoHistory.saveState('change type');
      const newType = e.target.value;
      el.curveType = newType;
      el.points = el.createDefaultPoints(newType);
      el.pivotPoint = 0;
      renderScene();
      updateInspector();
      updateHierarchy();
    });
    
    document.getElementById('inspector-reversed')?.addEventListener('change', (e) => {
      el.reversed = e.target.checked;
      renderScene();
    });
    
    document.getElementById('inspector-loc-reversed')?.addEventListener('change', (e) => {
      el.locationsReversed = e.target.checked;
      renderScene();
    });
    
    document.getElementById('inspector-lanes')?.addEventListener('change', (e) => {
      el.lanes = clamp(parseInt(e.target.value) || 16, 1, 32);
      renderScene();
    });
    
    document.getElementById('inspector-padding-lanes')?.addEventListener('change', (e) => {
      el.paddingLanes = clamp(parseInt(e.target.value) || 2, 0, 8);
      renderScene();
    });
    
    document.getElementById('inspector-reset-padding')?.addEventListener('change', (e) => {
      el.resetPadding = clamp(parseInt(e.target.value) || 0, 0, 10);
      renderScene();
    });
    
    document.getElementById('inspector-add-borders')?.addEventListener('change', (e) => {
      el.addBorders = e.target.checked;
      renderScene();
    });
    
    document.getElementById('inspector-single-type')?.addEventListener('change', (e) => {
      el.singleType = e.target.value;
      renderScene();
    });
    
    document.getElementById('inspector-start-loc-id')?.addEventListener('change', (e) => {
      el.startLocationID = parseInt(e.target.value) || 0;
      renderScene();
    });
  }
  
  // Event listeners - Control points (Line, Transition, Path)
  if (el.type === 'Line' || el.type === 'Transition' || el.type === 'Path') {
    document.querySelectorAll('.inspector-point-x').forEach(input => {
      input.addEventListener('change', (e) => {
        const idx = parseInt(e.target.dataset.index);
        if (el.points[idx]) {
          el.points[idx].x = parseFloat(e.target.value) || 0;
          renderScene();
          updateInspector();
        }
      });
    });
    
    document.querySelectorAll('.inspector-point-y').forEach(input => {
      input.addEventListener('change', (e) => {
        const idx = parseInt(e.target.dataset.index);
        if (el.points[idx]) {
          el.points[idx].y = parseFloat(e.target.value) || 0;
          renderScene();
          updateInspector();
        }
      });
    });
  }
  
  // Event listeners - Image properties
  if (el.type === 'Image') {
    document.getElementById('inspector-image-width')?.addEventListener('change', (e) => {
      el.width = parseFloat(e.target.value) || 100;
      renderScene();
    });
    
    document.getElementById('inspector-image-height')?.addEventListener('change', (e) => {
      el.height = parseFloat(e.target.value) || 100;
      renderScene();
    });
    
    document.getElementById('inspector-image-opacity')?.addEventListener('input', (e) => {
      el.opacity = parseFloat(e.target.value);
      document.getElementById('inspector-opacity-value').textContent = `${(el.opacity * 100).toFixed(0)}%`;
      renderScene();
    });
    
    document.getElementById('inspector-image-rotation')?.addEventListener('change', (e) => {
      el.rotation = parseFloat(e.target.value) || 0;
      renderScene();
    });
    
    document.getElementById('inspector-image-scale-x')?.addEventListener('change', (e) => {
      el.scaleX = parseFloat(e.target.value) || 1;
      renderScene();
    });
    
    document.getElementById('inspector-image-scale-y')?.addEventListener('change', (e) => {
      el.scaleY = parseFloat(e.target.value) || 1;
      renderScene();
    });
  }
}

// ============================================
// Viewport Update
// ============================================
function updateViewport() {
  const transform = `translate(${state.camera.x}px, ${state.camera.y}px) scale(${state.zoom})`;
  dom.viewport.style.transform = transform;
  
  const workspaceRect = dom.workspace.getBoundingClientRect();
  const centerScreenX = workspaceRect.width / 2;
  const centerScreenY = workspaceRect.height / 2;
  const centerWorldX = (centerScreenX - state.camera.x) / state.zoom;
  const centerWorldY = (centerScreenY - state.camera.y) / state.zoom;
  
  dom.zoomLevel.textContent = Math.round(state.zoom * 100) + '%';
  dom.cameraX.textContent = Math.round(centerWorldX);
  dom.cameraY.textContent = Math.round(centerWorldY);
}

// ============================================
// Gizmo Button State
// ============================================
function updateGizmoButtons() {
  const el = scene.selectedElement;
  const supportsTransform = el && el.supportsTransform();
  
  // Rotate and scale buttons disabled if no transform support
  dom.gizmoRotate.disabled = !supportsTransform;
  dom.gizmoScale.disabled = !supportsTransform;
  
  dom.gizmoRotate.classList.toggle('disabled', !supportsTransform);
  dom.gizmoScale.classList.toggle('disabled', !supportsTransform);
  
  // If current mode is not supported, switch to translate
  if (!supportsTransform && state.gizmoMode !== 'translate') {
    setGizmoMode('translate');
  }
}

function setGizmoMode(mode) {
  const el = scene.selectedElement;
  const supportsTransform = el && el.supportsTransform();
  
  // Don't allow rotate/scale if not supported
  if (!supportsTransform && (mode === 'rotate' || mode === 'scale')) {
    mode = 'translate';
  }
  
  state.gizmoMode = mode;
  
  dom.gizmoTranslate.classList.toggle('active', mode === 'translate');
  dom.gizmoRotate.classList.toggle('active', mode === 'rotate');
  dom.gizmoScale.classList.toggle('active', mode === 'scale');
  
  renderScene();
}
