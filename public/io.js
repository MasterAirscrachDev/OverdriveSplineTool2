/**
 * Overdrive Spline Tool 2 - IO
 * Handles saving and loading projects (placeholder)
 */

// ============================================
// File Format Version
// ============================================
const FILE_VERSION = '2.0';

// ============================================
// Project State
// ============================================
let currentProjectPath = null;
let projectModified = false;

function markProjectModified() {
  projectModified = true;
  updateWindowTitle();
}

function markProjectSaved() {
  projectModified = false;
  updateWindowTitle();
}

function updateWindowTitle() {
  const title = currentProjectPath 
    ? `Overdrive Spline Tool 2 - ${getFileName(currentProjectPath)}${projectModified ? '*' : ''}`
    : `Overdrive Spline Tool 2${projectModified ? '*' : ''}`;
  document.title = title;
}

function getFileName(path) {
  return path.split(/[/\\]/).pop() || 'Untitled';
}

// ============================================
// Serialization
// ============================================
function serializeNode(node) {
  return {
    id: node.id,
    x: node.x,
    y: node.y,
    rotation: node.rotation,
    scale: { x: node.scale.x, y: node.scale.y }
  };
}

function serializeElement(element) {
  const base = {
    id: element.id,
    type: element.type,
    name: element.name,
    pivot: serializeNode(element.pivot),
    visible: element.visible,
    locked: element.locked,
    expanded: element.expanded,
    children: element.children.map(child => serializeElement(child))
  };
  
  // Add type-specific properties
  if (element.type === 'Line') {
    base.lineType = element.lineType;
    base.thickness = element.thickness;
    base.color = element.color;
    base.pivotMode = element.pivotMode;
    base.dashLength = element.dashLength;
    base.spaceLength = element.spaceLength;
    base.points = element.points.map(serializeNode);
  } else if (element.type === 'Transition') {
    base.thickness = element.thickness;
    base.color = element.color;
    base.pivotMode = element.pivotMode;
    base.points = element.points.map(serializeNode);
  } else if (element.type === 'Path') {
    base.curveType = element.curveType;
    base.pivotMode = element.pivotMode;
    base.segmentID = element.segmentID;
    base.reversed = element.reversed;
    base.locationsReversed = element.locationsReversed;
    base.lanes = element.lanes;
    base.paddingLanes = element.paddingLanes;
    base.resetPadding = element.resetPadding;
    base.addBorders = element.addBorders;
    base.isSingle = element.isSingle;
    base.singleType = element.singleType;
    base.startLocationID = element.startLocationID;
    base.points = element.points.map(serializeNode);
  } else if (element.type === 'Image') {
    base.dataUrl = element.dataUrl;
    base.width = element.width;
    base.height = element.height;
    base.opacity = element.opacity;
    base.rotation = element.rotation;
    base.scaleX = element.scaleX;
    base.scaleY = element.scaleY;
    base.templateId = element.templateId;
  }
  
  return base;
}

function deserializeNode(data) {
  const node = new Node(data.x, data.y);
  node.id = data.id;
  node.rotation = data.rotation || 0;
  node.scale = data.scale ? { x: data.scale.x, y: data.scale.y } : { x: 1, y: 1 };
  return node;
}

function deserializeElement(data, parent = null) {
  let element;
  
  switch (data.type) {
    case 'Empty':
      element = new EmptyElement(data.name);
      break;
    case 'Line':
      element = new LineElement(data.lineType, data.name);
      element.thickness = data.thickness || 1;
      element.color = data.color || (data.lineType === 'dot' ? '#00ffff' : '#000000');
      element.pivotMode = data.pivotMode || 'start';
      element.dashLength = data.dashLength !== undefined ? data.dashLength : 1;
      element.spaceLength = data.spaceLength !== undefined ? data.spaceLength : 8;
      if (data.points) {
        element.points = data.points.map(deserializeNode);
      }
      break;
    case 'Transition':
      element = new TransitionElement(data.name);
      element.pivotMode = data.pivotMode || 'start';
      if (data.points) {
        element.points = data.points.map(deserializeNode);
      }
      break;
    case 'Path':
      element = new PathElement(data.curveType, data.name);
      element.pivotMode = data.pivotMode || 'start';
      element.segmentID = data.segmentID || 0;
      element.reversed = data.reversed || false;
      element.locationsReversed = data.locationsReversed || false;
      element.lanes = data.lanes || 16;
      element.paddingLanes = data.paddingLanes || 2;
      element.resetPadding = data.resetPadding || 0;
      element.addBorders = data.addBorders !== false;
      element.isSingle = data.isSingle || false;
      element.singleType = data.singleType || 'encoded';
      element.startLocationID = data.startLocationID || 0;
      if (data.points) {
        element.points = data.points.map(deserializeNode);
      }
      break;
    case 'Image':
      element = new ImageElement(data.name);
      element.dataUrl = data.dataUrl || '';
      element.width = data.width || 100;
      element.height = data.height || 100;
      element.opacity = data.opacity !== undefined ? data.opacity : 1;
      element.rotation = data.rotation || 0;
      element.scaleX = data.scaleX || 1;
      element.scaleY = data.scaleY || 1;
      element.templateId = data.templateId || null;
      break;
    default:
      element = new EmptyElement(data.name);
      element.type = data.type;
  }
  
  element.id = data.id;
  element.pivot = deserializeNode(data.pivot);
  element.visible = data.visible !== false;
  element.locked = data.locked || false;
  element.expanded = data.expanded !== false;
  element.parent = parent;
  
  // Deserialize children
  if (data.children && data.children.length > 0) {
    for (const childData of data.children) {
      const child = deserializeElement(childData, element);
      element.children.push(child);
    }
  }
  
  return element;
}

function serializeProject() {
  return {
    version: FILE_VERSION,
    created: new Date().toISOString(),
    elements: scene.elements.map(el => serializeElement(el)),
    viewport: {
      zoom: state.zoom,
      camera: { x: state.camera.x, y: state.camera.y }
    },
    counter: Element.counter
  };
}

function deserializeProject(data) {
  // Clear current scene
  scene.clear();
  
  // Restore elements
  if (data.elements) {
    for (const elData of data.elements) {
      const element = deserializeElement(elData);
      scene.elements.push(element);
    }
  }
  
  // Restore viewport state
  if (data.viewport) {
    state.zoom = data.viewport.zoom || 1;
    state.camera = data.viewport.camera || { x: 0, y: 0 };
  }
  
  // Restore counter
  if (data.counter) {
    Element.counter = data.counter;
  }
}

// ============================================
// Save/Load Operations
// ============================================
async function saveProject() {
  if (currentProjectPath) {
    await saveToPath(currentProjectPath);
  } else {
    await saveProjectAs();
  }
}

async function saveProjectAs() {
  if (!window.electronAPI) {
    console.log('Save As - Electron API not available');
    return;
  }
  
  const result = await window.electronAPI.showSaveDialog({
    title: 'Save Project',
    defaultPath: 'project.osp2',
    filters: [
      { name: 'Overdrive Spline Project', extensions: ['osp2'] },
      { name: 'JSON', extensions: ['json'] }
    ]
  });
  
  if (!result.canceled && result.filePath) {
    await saveToPath(result.filePath);
    currentProjectPath = result.filePath;
    markProjectSaved();
  }
}

async function saveToPath(filePath) {
  if (!window.electronAPI) {
    console.log('Save - Electron API not available');
    return;
  }
  
  const data = serializeProject();
  const json = JSON.stringify(data, null, 2);
  
  await window.electronAPI.writeFile(filePath, json);
  console.log('Project saved to:', filePath);
  markProjectSaved();
  showNotification('Project saved', 'success');
}

async function openProject() {
  if (!window.electronAPI) {
    console.log('Open - Electron API not available');
    return;
  }
  
  // Check for unsaved changes
  if (projectModified) {
    const proceed = confirm('You have unsaved changes. Continue without saving?');
    if (!proceed) return;
  }
  
  const result = await window.electronAPI.showOpenDialog({
    title: 'Open Project',
    filters: [
      { name: 'Overdrive Spline Project', extensions: ['osp2'] },
      { name: 'JSON', extensions: ['json'] },
      { name: 'All Files', extensions: ['*'] }
    ],
    properties: ['openFile']
  });
  
  if (!result.canceled && result.filePaths && result.filePaths.length > 0) {
    await loadFromPath(result.filePaths[0]);
  }
}

async function loadFromPath(filePath) {
  if (!window.electronAPI) {
    console.log('Load - Electron API not available');
    return;
  }
  
  const buffer = await window.electronAPI.readFile(filePath);
  // Convert buffer to string if needed
  const content = typeof buffer === 'string' ? buffer : new TextDecoder().decode(buffer);
  const data = JSON.parse(content);
  
  deserializeProject(data);
  currentProjectPath = filePath;
  
  // Update UI
  updateViewport();
  renderScene();
  updateHierarchy();
  updateInspector();
  updateGizmoButtons();
  markProjectSaved();
  
  console.log('Project loaded from:', filePath);
}

// ============================================
// New Project
// ============================================
function newProject() {
  if (projectModified) {
    const proceed = confirm('You have unsaved changes. Continue without saving?');
    if (!proceed) return false;
  }
  
  scene.clear();
  state.zoom = 1;
  state.camera = { x: 0, y: 0 };
  currentProjectPath = null;
  
  updateViewport();
  renderScene();
  updateHierarchy();
  updateInspector();
  updateGizmoButtons();
  markProjectSaved();
  
  return true;
}

// ============================================
// Prefabs System
// ============================================
const prefabs = [];

/**
 * Generate a small inline SVG thumbnail from a prefab's serialized element data.
 * Recursively collects all drawable paths, computes a bounding box, and scales
 * everything to fit in a square of `size` pixels.
 * Returns an SVG string, or null if the element has no drawable geometry.
 */
function generatePrefabThumbnailSVG(data, size = 60) {
  const paths = [];

  function collect(elData, parentX = 0, parentY = 0) {
    const pivotX = (elData.pivot?.x || 0) + parentX;
    const pivotY = (elData.pivot?.y || 0) + parentY;
    if (elData.points && elData.points.length >= 2) {
      paths.push({
        pts: elData.points.map(p => ({ x: pivotX + p.x, y: pivotY + p.y })),
        curveType: elData.lineType || elData.curveType || 'linear',
        color: elData.color || (elData.type === 'Path' ? '#ff6600' : '#ffffff'),
        isDot: elData.lineType === 'dot',
        isTransition: elData.type === 'Transition'
      });
    }
    if (elData.children) {
      for (const child of elData.children) collect(child, pivotX, pivotY);
    }
  }

  collect(data);
  if (paths.length === 0) return null;

  // Bounding box over all world-space points
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of paths) {
    for (const pt of p.pts) {
      if (pt.x < minX) minX = pt.x;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.y > maxY) maxY = pt.y;
    }
  }

  const padding = 8;
  const rangeW = maxX - minX || 1;
  const rangeH = maxY - minY || 1;
  const scale = (size - padding * 2) / Math.max(rangeW, rangeH);
  const offsetX = (size - rangeW * scale) / 2 - minX * scale;
  const offsetY = (size - rangeH * scale) / 2 - minY * scale;
  const tx = x => (x * scale + offsetX).toFixed(1);
  const ty = y => (y * scale + offsetY).toFixed(1);

  let svgPaths = '';
  for (const p of paths) {
    const pts = p.pts;
    let d;
    if (p.curveType === 'bezier' && pts.length >= 4) {
      d = `M ${tx(pts[0].x)} ${ty(pts[0].y)} C ${tx(pts[1].x)} ${ty(pts[1].y)}, ${tx(pts[2].x)} ${ty(pts[2].y)}, ${tx(pts[3].x)} ${ty(pts[3].y)}`;
    } else if (p.curveType === 'quadratic' && pts.length >= 3) {
      d = `M ${tx(pts[0].x)} ${ty(pts[0].y)} Q ${tx(pts[1].x)} ${ty(pts[1].y)}, ${tx(pts[2].x)} ${ty(pts[2].y)}`;
    } else {
      d = `M ${tx(pts[0].x)} ${ty(pts[0].y)}`;
      for (let i = 1; i < pts.length; i++) {
        d += ` L ${tx(pts[i].x)} ${ty(pts[i].y)}`;
      }
    }
    // Invert black lines so they're visible on the dark thumbnail background
    const stroke = p.color === '#000000' ? '#cccccc' : p.color;
    const dashAttr = p.isDot
      ? ' stroke-dasharray="2 3"'
      : p.isTransition ? ' stroke-dasharray="8 1"' : '';
    svgPaths += `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"${dashAttr}/>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${svgPaths}</svg>`;
}

function savePrefab(element) {
  // Clone the element with new IDs
  const data = serializeElement(element);
  
  // Generate new prefab ID
  const prefabId = generateUUID();
  
  const prefab = {
    id: prefabId,
    name: element.name,
    created: new Date().toISOString(),
    data: data
  };
  
  prefabs.push(prefab);
  updatePrefabsGrid();
  persistPrefabs();

  console.log('Prefab saved:', prefab.name);
  return prefab;
}

function instantiatePrefab(prefab) {
  // Generate new IDs for the instantiated element
  const regenerateIds = (data) => {
    data.id = generateUUID();
    if (data.pivot) data.pivot.id = generateUUID();
    if (data.points) {
      data.points = data.points.map(p => {
        p.id = generateUUID();
        return p;
      });
    }
    if (data.children) {
      data.children.forEach(regenerateIds);
    }
  };
  
  const dataClone = JSON.parse(JSON.stringify(prefab.data));
  regenerateIds(dataClone);
  
  const element = deserializeElement(dataClone);
  element.name = prefab.name + ' (copy)';
  
  // Position at camera center
  const workspaceRect = dom.workspace.getBoundingClientRect();
  const centerX = (workspaceRect.width / 2 - state.camera.x) / state.zoom;
  const centerY = (workspaceRect.height / 2 - state.camera.y) / state.zoom;
  element.setPosition(Math.round(centerX), Math.round(centerY));
  
  // Add to scene
  undoHistory.saveState('instantiate prefab');
  scene.addElement(element);
  scene.selectElement(element);
  
  renderScene();
  updateHierarchy();
  updateInspector();
  updateGizmoButtons();
  
  return element;
}

function deletePrefab(prefabId) {
  const idx = prefabs.findIndex(p => p.id === prefabId);
  if (idx >= 0) {
    prefabs.splice(idx, 1);
    updatePrefabsGrid();
    persistPrefabs();
  }
}

function updatePrefabsGrid() {
  const grid = dom.prefabsTab?.querySelector('.resource-grid');
  if (!grid) {
    console.error('Could not find .resource-grid in prefabs tab!');
    return;
  }

  if (prefabs.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'resource-empty';
    empty.textContent = 'No prefabs available. Drag elements from hierarchy to save.';
    grid.replaceChildren(empty);
    return;
  }

  grid.replaceChildren();
  for (const prefab of prefabs) {
    const item = createElement('div', {
      className: 'resource-item',
      'data-prefab-id': prefab.id,
      title: prefab.name
    });

    // SVG thumbnail (falls back to text icon for geometry-less elements)
    const thumb = createElement('div', { className: 'resource-thumbnail' });
    const svgMarkup = generatePrefabThumbnailSVG(prefab.data);
    if (svgMarkup) {
      thumb.innerHTML = svgMarkup;
    } else {
      const icon = createElement('span', {
        className: 'resource-icon',
        textContent: getElementIcon(prefab.data.type, prefab.data)
      });
      thumb.appendChild(icon);
    }
    item.appendChild(thumb);

    const label = createElement('span', {
      className: 'resource-name',
      textContent: prefab.name
    });
    item.appendChild(label);

    item.addEventListener('dblclick', () => instantiatePrefab(prefab));
    item.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (confirm(`Delete prefab "${prefab.name}"?`)) deletePrefab(prefab.id);
    });

    grid.appendChild(item);
  }
}

async function persistPrefabs() {
  if (!window.electronAPI?.savePrefabs) return;
  await window.electronAPI.savePrefabs(JSON.stringify(prefabs, null, 2));
}

async function loadGlobalPrefabs() {
  if (!window.electronAPI?.loadPrefabs) return;
  try {
    const json = await window.electronAPI.loadPrefabs();
    if (!json) return;
    const data = JSON.parse(json);
    if (Array.isArray(data)) {
      prefabs.length = 0;
      for (const p of data) prefabs.push(p);
      updatePrefabsGrid();
    }
  } catch (e) {
    console.warn('Failed to load global prefabs:', e);
  }
}

// ============================================
// Templates System
// ============================================
const templates = [];

function addTemplate(name, dataUrl, type) {
  const template = {
    id: generateUUID(),
    name: name,
    dataUrl: dataUrl,
    type: type // 'image' or 'svg'
  };
  
  templates.push(template);
  updateTemplatesGrid();
  
  console.log('Template added:', name);
  return template;
}

function deleteTemplate(templateId) {
  const idx = templates.findIndex(t => t.id === templateId);
  if (idx >= 0) {
    templates.splice(idx, 1);
    updateTemplatesGrid();
  }
}

function getTemplateById(templateId) {
  return templates.find(t => t.id === templateId);
}

function updateTemplatesGrid() {
  const grid = dom.templatesTab.querySelector('.resource-grid');
  if (!grid) return;
  
  if (templates.length === 0) {
    grid.innerHTML = '<div class="resource-empty">No templates available. Drag and drop images or SVG files to import.</div>';
    return;
  }
  
  grid.innerHTML = '';
  for (const template of templates) {
    const item = createElement('div', {
      className: 'resource-item',
      'data-template-id': template.id,
      title: template.name
    });
    
    const thumb = createElement('div', {
      className: 'resource-thumb'
    });
    
    if (template.type === 'image' || template.type === 'svg') {
      const img = createElement('img', {
        src: template.dataUrl,
        alt: template.name
      });
      thumb.appendChild(img);
    }
    
    item.appendChild(thumb);
    
    const label = createElement('span', {
      className: 'resource-label',
      textContent: template.name
    });
    item.appendChild(label);
    
    // Make draggable to workspace
    item.draggable = true;
    item.addEventListener('dragstart', (e) => {
      e.dataTransfer.setData('application/x-template-id', template.id);
      e.dataTransfer.effectAllowed = 'copy';
      state.templateDragId = template.id;
    });
    item.addEventListener('dragend', (e) => {
      state.templateDragId = null;
    });
    
    // Right-click to delete
    item.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (confirm(`Delete template "${template.name}"?`)) {
        deleteTemplate(template.id);
      }
    });
    
    grid.appendChild(item);
  }
}

function setupResourceDropZones() {
  // Templates tab drop zone for files
  const templatesGrid = dom.templatesTab;
  if (!templatesGrid) {
    console.error('Templates tab not found!');
    return;
  }
  
  templatesGrid.addEventListener('dragover', (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    templatesGrid.classList.add('drop-active');
  });
  
  templatesGrid.addEventListener('dragleave', (e) => {
    if (!templatesGrid.contains(e.relatedTarget)) {
      templatesGrid.classList.remove('drop-active');
    }
  });
  
  templatesGrid.addEventListener('drop', (e) => {
    e.preventDefault();
    templatesGrid.classList.remove('drop-active');
    
    const files = e.dataTransfer.files;
    for (const file of files) {
      handleTemplateFileDrop(file);
    }
  });
  
  // Prefabs tab drop zone for hierarchy elements
  const prefabsGrid = dom.prefabsTab;
  if (!prefabsGrid) {
    console.error('Prefabs tab not found!');
    return;
  }

  prefabsGrid.addEventListener('dragover', (e) => {
    // Only accept hierarchy drag
    if (state.hierarchyDragElement) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      prefabsGrid.classList.add('drop-active');
    }
  });
  
  prefabsGrid.addEventListener('dragleave', (e) => {
    if (!prefabsGrid.contains(e.relatedTarget)) {
      prefabsGrid.classList.remove('drop-active');
    }
  });
  
  prefabsGrid.addEventListener('drop', (e) => {
    e.preventDefault();
    e.stopPropagation(); // Prevent bubbling to resource browser
    prefabsGrid.classList.remove('drop-active');
    
    if (state.hierarchyDragElement) {
      savePrefab(state.hierarchyDragElement);
      switchTab('prefabs');
    }
  });
  
  // Also add drop handler to the Prefabs tab button (always visible)
  const prefabsTabBtn = document.querySelector('[data-tab="prefabs"]');
  if (prefabsTabBtn) {
    prefabsTabBtn.addEventListener('dragover', (e) => {
      if (state.hierarchyDragElement) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        prefabsTabBtn.classList.add('drop-highlight');
        // Auto-switch to prefabs tab when hovering
        switchTab('prefabs');
      }
    });
    
    prefabsTabBtn.addEventListener('dragleave', (e) => {
      prefabsTabBtn.classList.remove('drop-highlight');
    });
    
    prefabsTabBtn.addEventListener('drop', (e) => {
      e.preventDefault();
      e.stopPropagation(); // Prevent bubbling to resource browser
      prefabsTabBtn.classList.remove('drop-highlight');
      
      if (state.hierarchyDragElement) {
        savePrefab(state.hierarchyDragElement);
        switchTab('prefabs');
      }
    });
  }
  
  // Also handle drop on the entire resource browser when dragging hierarchy elements
  const resourceBrowser = dom.resourceBrowser;
  if (resourceBrowser) {
    resourceBrowser.addEventListener('dragover', (e) => {
      if (state.hierarchyDragElement) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        // Switch to prefabs tab when dragging over resource browser
        switchTab('prefabs');
      }
    });
    
    resourceBrowser.addEventListener('drop', (e) => {
      e.preventDefault();
      // This is a fallback - only create prefab if it wasn't handled by a child element
      if (state.hierarchyDragElement) {
        savePrefab(state.hierarchyDragElement);
        switchTab('prefabs');
      }
    });
  }

  // Load globally persisted prefabs on startup
  loadGlobalPrefabs();
}

function handleTemplateFileDrop(file) {
  const ext = file.name.split('.').pop().toLowerCase();
  
  if (ext === 'png' || ext === 'jpg' || ext === 'jpeg' || ext === 'gif' || ext === 'webp') {
    // Image file
    const reader = new FileReader();
    reader.onload = (e) => {
      addTemplate(file.name, e.target.result, 'image');
    };
    reader.readAsDataURL(file);
  } else if (ext === 'svg') {
    // SVG file
    const reader = new FileReader();
    reader.onload = (e) => {
      const svgContent = e.target.result;
      const dataUrl = 'data:image/svg+xml;base64,' + btoa(svgContent);
      addTemplate(file.name, dataUrl, 'svg');
    };
    reader.readAsText(file);
  } else {
    console.warn('Unsupported file type:', ext);
  }
}

// ============================================
// Export Functions
// ============================================

async function exportAsSVG() {
  if (!window.electronAPI) {
    console.log('Export SVG - Electron API not available');
    return;
  }
  
  const result = await window.electronAPI.showSaveDialog({
    title: 'Export as SVG',
    defaultPath: 'track-export.svg',
    filters: [
      { name: 'SVG Files', extensions: ['svg'] }
    ]
  });
  
  if (!result.canceled && result.filePath) {
    const svgContent = generateExportSVG();
    await window.electronAPI.writeFile(result.filePath, svgContent);
    console.log('SVG exported to:', result.filePath);
  }
}

async function exportAsPDF() {
  if (!window.electronAPI) {
    console.log('Export PDF - Electron API not available');
    return;
  }
  
  // Calculate paper size first to include in default filename
  const paperInfo = calculateSmallestASize(state.exportArea.width, state.exportArea.height);
  const paperSuffix = paperInfo.name.replace(/[^A-Za-z0-9]/g, ''); // Clean name for filename
  
  const result = await window.electronAPI.showSaveDialog({
    title: 'Export as PDF',
    defaultPath: `track-export-${paperSuffix}.pdf`,
    filters: [
      { name: 'PDF Files', extensions: ['pdf'] }
    ]
  });
  
  if (!result.canceled && result.filePath) {
    const svgContent = generateExportSVG();
    
    // Debug output
    console.log('Export PDF - Export Area:', state.exportArea);
    console.log('Export PDF - Paper:', paperInfo);
    console.log('Export PDF - SVG Content length:', svgContent.length);
    console.log('Export PDF - SVG Content preview:', svgContent.substring(0, 500));
    
    // Request PDF generation from main process
    const pdfResult = await window.electronAPI.exportPDF({
      filePath: result.filePath,
      svgContent: svgContent,
      width: state.exportArea.width,
      height: state.exportArea.height,
      paperWidth: paperInfo.width,
      paperHeight: paperInfo.height,
      paperName: paperInfo.name
    });
    
    if (pdfResult && pdfResult.success) {
      console.log('PDF exported successfully to:', result.filePath);
    } else {
      console.error('PDF export failed:', pdfResult?.error);
    }
  }
}

function generateExportSVG() {
  const area = state.exportArea;
  
  // Create a new SVG element with the export area dimensions
  let svgContent = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" 
     width="${area.width}mm" 
     height="${area.height}mm" 
     viewBox="${area.x} ${area.y} ${area.width} ${area.height}">
  <style>
    /* Embedded styles for export */
    .track-path { fill: none; }
    .track-fill { stroke: none; }
  </style>
  <g id="exported-content">
`;

  // Render all visible elements within the export area
  for (const el of scene.elements) {
    svgContent += generateElementSVG(el);
  }
  
  svgContent += `  </g>
</svg>`;

  return svgContent;
}

function generateElementSVG(element, indent = '    ') {
  // Skip hidden elements
  if (!element.isVisible()) {
    return '';
  }
  
  let svg = '';
  
  // Generate SVG based on element type
  if (element.type === 'Line') {
    svg += generateLineSVG(element, indent);
  } else if (element.type === 'Transition') {
    svg += generateTransitionSVG(element, indent);
  } else if (element.type === 'Path') {
    svg += generatePathSVG(element, indent);
  } else if (element.type === 'Image') {
    svg += generateImageSVG(element, indent);
  }
  
  // Recursively generate children
  for (const child of element.children) {
    svg += generateElementSVG(child, indent);
  }
  
  return svg;
}

function generateLineSVG(element, indent) {
  const pathData = element.getPathData();
  if (!pathData) return '';
  
  // Dot lines have a dash pattern with rectangular dots (butt linecap)
  if (element.lineType === 'dot') {
    const dashArray = `${element.dashLength},${element.spaceLength}`;
    return `${indent}<path d="${pathData}" stroke="${element.color}" stroke-width="${element.thickness}" fill="none" stroke-linecap="butt" stroke-dasharray="${dashArray}"/>\n`;
  }
  
  return `${indent}<path d="${pathData}" stroke="${element.color}" stroke-width="${element.thickness}" fill="none" stroke-linecap="butt"/>\n`;
}

function generateTransitionSVG(element, indent) {
  const pathData = element.getPathData();
  if (!pathData) return '';
  
  // Transition has dash pattern
  const dashArray = `${8},${element.thickness > 0 ? 1 : 0}`;
  return `${indent}<path d="${pathData}" stroke="${element.color}" stroke-width="${element.thickness}" fill="none" stroke-linecap="butt" stroke-dasharray="${dashArray}"/>\n`;
}

function generatePathSVG(element, indent) {
  // For Path elements, always generate full track encoding for export
  // (don't check viewMode - we want full tracks in exports)
  // Save current viewMode and set to 'full' for export
  const savedViewMode = trackGenerator.getViewMode();
  trackGenerator.setViewMode('full');
  
  const result = trackGenerator.generateTrackSVGString(element, indent);
  
  // Restore viewMode
  trackGenerator.setViewMode(savedViewMode);
  
  return result;
}

function generateImageSVG(element, indent) {
  if (!element.template || !element.template.dataUrl) return '';
  
  const pos = element.getWorldPosition();
  const width = element.width || 100;
  const height = element.height || 100;
  
  return `${indent}<image x="${pos.x - width/2}" y="${pos.y - height/2}" width="${width}" height="${height}" href="${element.template.dataUrl}"/>\n`;
}
