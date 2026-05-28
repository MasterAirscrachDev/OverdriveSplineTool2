# Overdrive Spline Tool 2
(This was the plan file for this version of the tool, used to provide guidance to AI Coding Models -Airscrach)
Electron application for creating and editing Anki Overdrive track splines with full encoding support - Version 2 with Unity-inspired UI.

## Getting Started

```bash
# Install dependencies
npm install

# Build TypeScript and run the application
npm start

# Run in development mode (with DevTools)
npm run dev
```

## Project Structure

```
OverdriveSplineTool2
├── package.json         # Project configuration
├── tsconfig.json        # TypeScript configuration
├── src/                 # TypeScript source files
│   ├── main.ts          # Electron main process
│   ├── preload.ts       # Preload script for IPC
│   └── electron.d.ts    # Type definitions
└── public/              # Frontend files
    ├── index.html       # Main UI layout
    ├── styles.css       # Styling (dark theme)
    └── app.js           # UI logic
```


# Layout
V2 will use a unity inspired layout.
top toolbar, workspace canvas, heirarchy and inspector panels on the right, and resource browser on the bottom.


# Toolbar
the toolbar will have reduced features
- zoom level
- zoom reset
- camera position display
- view dropdown (spline, simple, full)
- toggle for overdrive grid
- file menu (new, open, save)
- toggle to switch into export mode (for exporting to svg, pdf)

# Workspace
the workspace will be similar to v1, but a default gizmo that will be used to manipulate nodes in the workspace. The gizmo will have a translate, rotate, and scale mode. The workspace will also have a grid that can be toggled on and off.

# Heirarchy
the heirarchy will display the nodes in the workspace in a tree structure. The nodes can be selected and manipulated from the heirarchy. The heirarchy will also have a search bar to quickly find nodes.
node trees can be minimized and expanded, and nodes can be dragged and dropped to change their parent-child relationships (where applicable).

# Inspector
the inspector will display the properties of the selected node in the workspace. The properties can be edited and will update the node in real time. 
the inspector will show the node's name, type, position, (rotation and scale if applicable), and any custom properties that the node may have.
after that the inspector will show the any other child nodes that the parent node may have, and allow for quick editing of those child nodes as well.

# Resource Browser (Assets)
The resource browser will display the assets that are available for use in the workspace. The assets can be dragged and dropped into the workspace to create new Elements. The resource browser will also have a search bar to quickly find assets. The assets will be organized into folders for easy navigation.
Templates and Prefabs will be the 2 asset types, where Templates are images or svg files that can be used as a base or refrence when creating new Elements, and Prefabs are pre/user-made Elements that can be reused in the workspace. Prefabs will be saved as JSON files that contain all the properties of the Element, and can be imported and exported for sharing with other users.

# Elements (And Nodes)
There are 3 types of things that will be in the workspace, Templates, Elements and Nodes.
## Nodes (The root of anything)
The Node represents a single point in the workspace, and can be used to create more complex shapes and paths if a node has child nodes then it can also be scaled and rotated (applying the change as a appropriate translation to the child nodes). A node can only have one parent.
## Elements (The building blocks of the workspace)
An Element is a collection of nodes in some form. and has a node in itself (the pivot)
Elements cannot contain Templates, but they can contain other Elements. 
Examples of Elements include:
- Empty Element: 1 node that can be used as a parent for other nodes and elements, but does not render anything itself
- Linear Path Element: has 2 child nodes that are connected by a straight line, and can be manipulated to change the position of the nodes and the line between them.
Pivot can be set to either end of the line, or the center of the line, and the element will rotate and scale around that pivot point.
- Transition Line Element: same as the Line element, but uses the special Transition rendering.
- Line Element: a collection of nodes that are connected by straight lines, and can be manipulated to change the position of the nodes and the lines between them. The element can be rotated and scaled around a pivot point, which can be set to any of the nodes in the element, or the center of the element.
- Bezier Path Element: 2 child nodes that are connected by a bezier curve, each node has a control point that can be manipulated to change the shape of the curve. The element can be rotated and scaled around a pivot point, which can be set to either end of the curve, or the center of the curve.
- Quadratic Bezier Path Element: similar to the bezier path element, but with only one control point for the curve. (has 3 child nodes, 2 for the ends of the curve and 1 for the control point)

## Templates (The visual refrenc for creating new Elements)
A Template is a visual reference that can be used when creating new Elements. Templates can be images or SVG files that can be imported into the resource browser and used as a base for creating new Elements in the workspace. Templates can only be moved, rotated and scaled as they contain no child nodes, and cannot be used as a parent for other nodes or elements. They are purely for visual reference when creating new Elements in the workspace.
The user should also be able to create an Empty Template Collection that can be used to organize templates in the hierarchy, and can be used to group templates together for easy access when creating new Elements in the workspace. The template collection will not render anything itself, but can be used to organize templates in the hierarchy and make it easier to find the templates when creating new Elements in the workspace.