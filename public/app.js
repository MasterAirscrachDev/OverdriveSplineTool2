/**
 * Overdrive Spline Tool 2 - Application Orchestrator
 * Main entry point that ties all modules together
 * 
 * Module dependencies (loaded in order):
 * 1. utilities.js  - UUID, math, DOM helpers
 * 2. workspace.js  - Element classes, scene, state, dom cache
 * 3. rendering.js  - SVG rendering, hierarchy, inspector UI
 * 4. inputs.js     - Keyboard, toolbar, menu handlers
 * 5. gizmos.js     - Workspace mouse interactions
 * 6. io.js         - Save/load operations
 * 7. app.js        - This file (orchestrator)
 */

// ============================================
// Application Initialization
// ============================================
function init() {
  console.log('Overdrive Spline Tool 2 - Initializing...');
  
  // Cache DOM elements first (from workspace.js)
  cacheDOMElements();
  
  // Setup event handlers
  setupInputs();   // From inputs.js
  setupGizmos();   // From gizmos.js
  setupHierarchyTreeDropZone(); // From rendering.js
  setupResourceDropZones();     // From io.js
  
  // Initialize UI
  updateUI();
  
  // Update window title
  updateWindowTitle();
  
  console.log('Overdrive Spline Tool 2 - Ready');
}

// ============================================
// UI Update
// ============================================
function updateUI() {
  updateViewport();
  setGizmoMode(state.gizmoMode);
  updateHierarchy();
  updateInspector();
  updateGizmoButtons();
  renderScene();
}

// ============================================
// Start Application
// ============================================
document.addEventListener('DOMContentLoaded', init);
