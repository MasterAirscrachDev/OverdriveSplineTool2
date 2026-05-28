/**
 * Overdrive Spline Tool 2 - Inputs
 * Handles global event handlers (keyboard, menus, toolbar)
 */

// ============================================
// Input Initialization
// ============================================
function setupInputs() {
  setupKeyboard();
  setupToolbar();
  setupFileMenu();
  setupAddMenu();
  setupHierarchyPanel();
  setupExportControls();
  setupTabs();
  setupPanelResizers();
}

// ============================================
// Keyboard Handling
// ============================================
function setupKeyboard() {
  document.addEventListener('keydown', handleKeyDown);
}

function handleKeyDown(e) {
  // Don't handle if typing in an input
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
  
  // Save (Ctrl+S)
  if (e.ctrlKey && e.key === 's') {
    e.preventDefault();
    saveProject();
    return;
  }
  
  // Duplicate (Ctrl+D)
  if (e.ctrlKey && e.key === 'd') {
    e.preventDefault();
    if (scene.selectedElement) {
      duplicateElement(scene.selectedElement);
    }
    return;
  }
  
  // Undo/Redo
  if (e.ctrlKey && e.key === 'z') {
    e.preventDefault();
    if (undoHistory.undo()) {
      renderScene();
      updateHierarchy();
      updateInspector();
      updateGizmoButtons();
    }
    return;
  }
  
  if (e.ctrlKey && e.key === 'y') {
    e.preventDefault();
    if (undoHistory.redo()) {
      renderScene();
      updateHierarchy();
      updateInspector();
      updateGizmoButtons();
    }
    return;
  }
  
  // Gizmo shortcuts
  if (e.key === 'w' || e.key === 'W') {
    setGizmoMode('translate');
  } else if (e.key === 'e' || e.key === 'E') {
    setGizmoMode('rotate');
  } else if (e.key === 'r' || e.key === 'R') {
    setGizmoMode('scale');
  }
  
  // Delete selected element
  if ((e.key === 'Delete' || e.key === 'Backspace') && scene.selectedElement) {
    undoHistory.saveState('delete');
    scene.removeElement(scene.selectedElement);
    renderScene();
    updateHierarchy();
    updateInspector();
    updateGizmoButtons();
  }
  
  // Escape to deselect
  if (e.key === 'Escape') {
    scene.clearSelection();
    renderScene();
    updateHierarchy();
    updateInspector();
    updateGizmoButtons();
  }
  
  // Focus on selected (F key)
  if (e.key === 'f' || e.key === 'F') {
    if (scene.selectedElement) {
      focusOnElement(scene.selectedElement);
    }
  }
}

// Focus camera on an element
function focusOnElement(element) {
  const pos = element.getWorldPosition();
  const workspaceRect = dom.workspace.getBoundingClientRect();
  
  state.camera.x = workspaceRect.width / 2 - pos.x * state.zoom;
  state.camera.y = workspaceRect.height / 2 - pos.y * state.zoom;
  
  updateViewport();
  renderScene();
}

// ============================================
// Toolbar Controls
// ============================================
function setupToolbar() {
  // Zoom controls
  dom.zoomIn.addEventListener('click', () => setZoom(state.zoom * CONSTANTS.ZOOM_STEP));
  dom.zoomOut.addEventListener('click', () => setZoom(state.zoom / CONSTANTS.ZOOM_STEP));
  dom.zoomReset.addEventListener('click', () => {
    setZoom(1);
    state.camera = { x: 0, y: 0 };
    updateViewport();
    renderScene();
  });
  
  // Gizmo mode buttons
  dom.gizmoTranslate.addEventListener('click', () => setGizmoMode('translate'));
  dom.gizmoRotate.addEventListener('click', () => setGizmoMode('rotate'));
  dom.gizmoScale.addEventListener('click', () => setGizmoMode('scale'));
  
  // View mode dropdown
  dom.viewMode.addEventListener('change', (e) => {
    state.viewMode = e.target.value;
    trackGenerator.setViewMode(e.target.value);
    renderScene();
  });
  
  // Overdrive grid toggle
  dom.overdriveGridToggle.addEventListener('change', (e) => {
    state.overdriveGridEnabled = e.target.checked;
    dom.overdriveGridBg.style.display = state.overdriveGridEnabled ? 'block' : 'none';
  });
  
  // Export mode toggle
  dom.exportModeBtn.addEventListener('click', toggleExportMode);
}

function setZoom(newZoom) {
  state.zoom = clamp(newZoom, CONSTANTS.ZOOM_MIN, CONSTANTS.ZOOM_MAX);
  updateViewport();
  renderScene();
}

function toggleExportMode() {
  state.exportMode = !state.exportMode;
  dom.app.classList.toggle('export-mode', state.exportMode);
  dom.exportModeBtn.classList.toggle('active', state.exportMode);
  
  if (state.exportMode) {
    updateExportControls();
  }
  
  renderScene();
}

// ============================================
// Export Mode Controls
// ============================================
function setupExportControls() {
  // Position inputs
  document.getElementById('export-x')?.addEventListener('input', (e) => {
    state.exportArea.x = parseFloat(e.target.value) || 0;
    renderScene();
  });
  
  document.getElementById('export-y')?.addEventListener('input', (e) => {
    state.exportArea.y = parseFloat(e.target.value) || 0;
    renderScene();
  });
  
  // Size inputs
  document.getElementById('export-width')?.addEventListener('input', (e) => {
    state.exportArea.width = Math.max(10, parseFloat(e.target.value) || 100);
    updateExportPaperSize();
    renderScene();
  });
  
  document.getElementById('export-height')?.addEventListener('input', (e) => {
    state.exportArea.height = Math.max(10, parseFloat(e.target.value) || 100);
    updateExportPaperSize();
    renderScene();
  });
  
  // Quick size buttons
  document.querySelectorAll('.export-quick-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const size = btn.dataset.size;
      const paperSize = getASizeDimensions(size);
      if (paperSize) {
        state.exportArea.width = paperSize.width;
        state.exportArea.height = paperSize.height;
        updateExportControls();
        renderScene();
      }
    });
  });
  
  // Export buttons
  document.getElementById('export-svg-btn')?.addEventListener('click', exportAsSVG);
  document.getElementById('export-pdf-btn')?.addEventListener('click', exportAsPDF);
}

function updateExportControls() {
  const xInput = document.getElementById('export-x');
  const yInput = document.getElementById('export-y');
  const widthInput = document.getElementById('export-width');
  const heightInput = document.getElementById('export-height');
  
  if (xInput) xInput.value = Math.round(state.exportArea.x);
  if (yInput) yInput.value = Math.round(state.exportArea.y);
  if (widthInput) widthInput.value = Math.round(state.exportArea.width);
  if (heightInput) heightInput.value = Math.round(state.exportArea.height);
  
  updateExportPaperSize();
}

function updateExportPaperSize() {
  const paperInfo = calculateSmallestASize(state.exportArea.width, state.exportArea.height);
  const paperSizeEl = document.getElementById('export-paper-size');
  if (paperSizeEl) {
    paperSizeEl.textContent = `${paperInfo.name} (${paperInfo.width} × ${paperInfo.height} mm)`;
  }
}

// A-size paper dimensions in mm (portrait orientation)
const A_SIZES = {
  a4: { width: 210, height: 297 },
  a3: { width: 297, height: 420 },
  a2: { width: 420, height: 594 },
  a1: { width: 594, height: 841 },
  a0: { width: 841, height: 1189 }
};

function getASizeDimensions(size) {
  return A_SIZES[size.toLowerCase()];
}

function calculateSmallestASize(contentWidth, contentHeight) {
  // Find smallest A-size that can contain the content
  // Check both orientations (portrait and landscape)
  const sizes = ['a4', 'a3', 'a2', 'a1', 'a0'];
  
  for (const sizeName of sizes) {
    const paper = A_SIZES[sizeName];
    // Check portrait
    if (contentWidth <= paper.width && contentHeight <= paper.height) {
      return { name: sizeName.toUpperCase(), width: paper.width, height: paper.height, landscape: false };
    }
    // Check landscape
    if (contentWidth <= paper.height && contentHeight <= paper.width) {
      return { name: sizeName.toUpperCase() + ' (Landscape)', width: paper.height, height: paper.width, landscape: true };
    }
  }
  
  // Content is too large for A0
  return { name: 'Custom (>A0)', width: Math.ceil(contentWidth), height: Math.ceil(contentHeight), landscape: false };
}

// ============================================
// File Menu
// ============================================
function setupFileMenu() {
  document.getElementById('file-new')?.addEventListener('click', () => {
    if (confirm('Create new project? Unsaved changes will be lost.')) {
      scene.clear();
      undoHistory.clear();
      renderScene();
      updateHierarchy();
      updateInspector();
      updateGizmoButtons();
    }
  });
  
  document.getElementById('file-open')?.addEventListener('click', () => {
    openProject();
  });
  
  document.getElementById('file-save')?.addEventListener('click', () => {
    saveProject();
  });
  
  document.getElementById('file-save-as')?.addEventListener('click', () => {
    saveProjectAs();
  });
}

// ============================================
// Add Menu
// ============================================
function setupAddMenu() {
  document.getElementById('add-empty')?.addEventListener('click', () => {
    createEmptyElement();
  });
  
  document.getElementById('add-linear')?.addEventListener('click', () => {
    createLineElement('linear');
  });
  
  document.getElementById('add-bezier')?.addEventListener('click', () => {
    createLineElement('bezier');
  });
  
  document.getElementById('add-quadratic')?.addEventListener('click', () => {
    createLineElement('quadratic');
  });
  
  document.getElementById('add-dot')?.addEventListener('click', () => {
    createLineElement('dot');
  });
  
  document.getElementById('add-transition')?.addEventListener('click', () => {
    createTransitionElement();
  });
  
  // Path elements (Overdrive track segments)
  document.getElementById('add-path-linear')?.addEventListener('click', () => {
    createPathElement('linear');
  });
  
  document.getElementById('add-path-bezier')?.addEventListener('click', () => {
    createPathElement('bezier');
  });
  
  document.getElementById('add-path-quadratic')?.addEventListener('click', () => {
    createPathElement('quadratic');
  });
  
  // Single path elements (no transitions)
  document.getElementById('add-single-path-linear')?.addEventListener('click', () => {
    createSinglePathElement('linear');
  });
  
  document.getElementById('add-single-path-bezier')?.addEventListener('click', () => {
    createSinglePathElement('bezier');
  });
  
  document.getElementById('add-single-path-quadratic')?.addEventListener('click', () => {
    createSinglePathElement('quadratic');
  });
}

// ============================================
// Hierarchy Panel Controls
// ============================================
function setupHierarchyPanel() {
  // Show all (unhide all elements)
  document.getElementById('hierarchy-show-all')?.addEventListener('click', () => {
    scene.elements.forEach(element => showAllElements(element));
    updateHierarchy();
    renderScene();
  });
  
  // Collapse all hierarchy items
  document.getElementById('hierarchy-collapse-all')?.addEventListener('click', () => {
    document.querySelectorAll('.hierarchy-item.expanded').forEach(item => {
      item.classList.remove('expanded');
    });
  });
  
  // Expand all hierarchy items
  document.getElementById('hierarchy-expand-all')?.addEventListener('click', () => {
    document.querySelectorAll('.hierarchy-item').forEach(item => {
      if (item.querySelector('.hierarchy-children')?.children.length > 0) {
        item.classList.add('expanded');
      }
    });
  });
}

// Recursively show all elements
function showAllElements(element) {
  element.visible = true;
  element.children.forEach(child => showAllElements(child));
}

// ============================================
// Element Creation
// ============================================
function createEmptyElement() {
  // Save state for undo before creating element
  undoHistory.saveState('create');
  
  // Create at center of current view
  const workspaceRect = dom.workspace.getBoundingClientRect();
  const centerX = (workspaceRect.width / 2 - state.camera.x) / state.zoom;
  const centerY = (workspaceRect.height / 2 - state.camera.y) / state.zoom;
  
  const element = new EmptyElement();
  element.setPosition(Math.round(centerX), Math.round(centerY));
  
  // If we have a selected element, make new element a sibling
  if (scene.selectedElement && scene.selectedElement.parent) {
    scene.selectedElement.parent.addChild(element);
  } else {
    scene.addElement(element);
  }
  
  scene.selectElement(element);
  
  renderScene();
  updateHierarchy();
  updateInspector();
  updateGizmoButtons();
  
  console.log('Created Empty Element:', element.name, 'at', element.pivot.x, element.pivot.y);
}

function createLineElement(lineType) {
  // Save state for undo before creating element
  undoHistory.saveState('create');
  
  // Create at center of current view
  const workspaceRect = dom.workspace.getBoundingClientRect();
  const centerX = (workspaceRect.width / 2 - state.camera.x) / state.zoom;
  const centerY = (workspaceRect.height / 2 - state.camera.y) / state.zoom;
  
  const element = new LineElement(lineType);
  element.setPosition(Math.round(centerX), Math.round(centerY));
  
  // If we have a selected element, make new element a sibling
  if (scene.selectedElement && scene.selectedElement.parent) {
    scene.selectedElement.parent.addChild(element);
  } else {
    scene.addElement(element);
  }
  
  scene.selectElement(element);
  
  renderScene();
  updateHierarchy();
  updateInspector();
  updateGizmoButtons();
  
  console.log('Created Line Element:', element.name, 'type:', lineType);
}

function createTransitionElement() {
  // Save state for undo before creating element
  undoHistory.saveState('create');
  
  // Create at center of current view
  const workspaceRect = dom.workspace.getBoundingClientRect();
  const centerX = (workspaceRect.width / 2 - state.camera.x) / state.zoom;
  const centerY = (workspaceRect.height / 2 - state.camera.y) / state.zoom;
  
  const element = new TransitionElement();
  element.setPosition(Math.round(centerX), Math.round(centerY));
  
  // If we have a selected element, make new element a sibling
  if (scene.selectedElement && scene.selectedElement.parent) {
    scene.selectedElement.parent.addChild(element);
  } else {
    scene.addElement(element);
  }
  
  scene.selectElement(element);
  
  renderScene();
  updateHierarchy();
  updateInspector();
  updateGizmoButtons();
  
  console.log('Created Transition Element:', element.name);
}

function createPathElement(curveType) {
  // Save state for undo before creating element
  undoHistory.saveState('create');
  
  // Create at center of current view
  const workspaceRect = dom.workspace.getBoundingClientRect();
  const centerX = (workspaceRect.width / 2 - state.camera.x) / state.zoom;
  const centerY = (workspaceRect.height / 2 - state.camera.y) / state.zoom;
  
  const element = new PathElement(curveType);
  element.setPosition(Math.round(centerX), Math.round(centerY));
  
  // Auto-assign next segment ID based on existing paths
  const existingPaths = scene.getAllElements().filter(e => e.type === 'Path');
  element.segmentID = existingPaths.length;
  
  // If we have a selected element, make new element a sibling
  if (scene.selectedElement && scene.selectedElement.parent) {
    scene.selectedElement.parent.addChild(element);
  } else {
    scene.addElement(element);
  }
  
  scene.selectElement(element);
  
  renderScene();
  updateHierarchy();
  updateInspector();
  updateGizmoButtons();
  
  console.log('Created Path Element:', element.name, 'type:', curveType, 'ID:', element.segmentID);
}

function createSinglePathElement(curveType) {
  // Save state for undo before creating element
  undoHistory.saveState('create');
  
  // Create at center of current view
  const workspaceRect = dom.workspace.getBoundingClientRect();
  const centerX = (workspaceRect.width / 2 - state.camera.x) / state.zoom;
  const centerY = (workspaceRect.height / 2 - state.camera.y) / state.zoom;
  
  const element = new PathElement(curveType);
  element.setPosition(Math.round(centerX), Math.round(centerY));
  
  // Set as single path (no transitions)
  element.isSingle = true;
  element.singleType = 'encoded';
  element.name = `Single Path ${Element.counter - 1}`;
  
  // Auto-assign next segment ID based on existing paths
  const existingPaths = scene.getAllElements().filter(e => e.type === 'Path');
  element.segmentID = existingPaths.length;
  
  // If we have a selected element, make new element a sibling
  if (scene.selectedElement && scene.selectedElement.parent) {
    scene.selectedElement.parent.addChild(element);
  } else {
    scene.addElement(element);
  }
  
  scene.selectElement(element);
  
  renderScene();
  updateHierarchy();
  updateInspector();
  updateGizmoButtons();
  
  console.log('Created Single Path Element:', element.name, 'type:', curveType, 'ID:', element.segmentID);
}

// ============================================
// Resource Browser Tabs
// ============================================
function setupTabs() {
  dom.tabButtons.forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });
}

function switchTab(tabName) {
  dom.tabButtons.forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });
  
  dom.templatesTab.classList.toggle('active', tabName === 'templates');
  dom.prefabsTab.classList.toggle('active', tabName === 'prefabs');
}

// ============================================
// Panel Resizers
// ============================================
function setupPanelResizers() {
  const hierarchyResizer = dom.hierarchyInspectorResizer;
  const hierarchyPanel = dom.hierarchyPanel;
  let isResizingHierarchy = false;
  
  hierarchyResizer.addEventListener('mousedown', (e) => {
    isResizingHierarchy = true;
    document.body.style.cursor = 'ew-resize';
    e.preventDefault();
  });
  
  const rightPanelResizer = dom.rightPanelResizer;
  const rightPanels = dom.rightPanels;
  let isResizingRightPanel = false;
  
  rightPanelResizer.addEventListener('mousedown', (e) => {
    isResizingRightPanel = true;
    document.body.style.cursor = 'ew-resize';
    e.preventDefault();
  });
  
  document.addEventListener('mousemove', (e) => {
    if (isResizingHierarchy) {
      const container = document.getElementById('right-panels');
      const containerRect = container.getBoundingClientRect();
      const newWidth = e.clientX - containerRect.left;
      const minWidth = 120;
      const maxWidth = containerRect.width - 150;
      
      hierarchyPanel.style.flex = 'none';
      hierarchyPanel.style.width = clamp(newWidth, minWidth, maxWidth) + 'px';
    }
    
    if (isResizingRightPanel) {
      const appRect = dom.app.getBoundingClientRect();
      const newWidth = appRect.right - e.clientX;
      const minWidth = 300;
      const maxWidth = appRect.width - 400;
      
      rightPanels.style.width = clamp(newWidth, minWidth, maxWidth) + 'px';
    }
  });
  
  document.addEventListener('mouseup', () => {
    if (isResizingHierarchy || isResizingRightPanel) {
      isResizingHierarchy = false;
      isResizingRightPanel = false;
      document.body.style.cursor = '';
    }
  });
}
