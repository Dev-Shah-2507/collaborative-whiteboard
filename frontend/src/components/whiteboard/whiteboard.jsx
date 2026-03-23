import { useState, useRef, useEffect } from 'react';
import { fabric } from 'fabric';
// import { Group, Text, util } from 'fabric';
import Toolbar from './Toolbar';
import PropertiesBar from './PropertiesBar';
import './whiteboard.css';
import { v4 as uuidv4 } from 'uuid';
import UserListPanel from './userpanellist';
import { toast } from 'react-toastify';

// Destructure fabric classes at top level
const { Canvas, PencilBrush, Line, Rect, Circle, IText ,Text , Group , util } = fabric;

const Whiteboard = ({ roomId, username , socketRef }) => {

  // ==================== STATE MANAGEMENT ====================
  const [activeTool, setActiveTool] = useState('select');
  const activeToolRef = useRef(activeTool);

  useEffect(() => {
    activeToolRef.current = activeTool;
  }, [activeTool]);

  const [strokeColor, setStrokeColor] = useState('#000000');
  const [fillColor, setFillColor] = useState('#ffffff');
  const [strokeWidth, setStrokeWidth] = useState(5);

  const [fontFamily, setFontFamily] = useState('Arial');
  const [fontSize, setFontSize] = useState(40);

  const cursorLastSentTimeRef = useRef(0);
  const CURSOR_THROTTLE_INTERVAL = 100;
  const remoteCursorsRef = useRef({})

  // ==================== REFS ====================
  const canvasRef = useRef(null);
  const fabricCanvasRef = useRef(null);
  const drawingState = useRef({
    isDrawing: false,
    currentShape: null,
    startX: 0,
    startY: 0,
  });
    const CURSOR_COLORS = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', '#98D8C8', '#F7DC6F'];
let colorIndex = 0;

const getNextCursorColor = () => {
  const color = CURSOR_COLORS[colorIndex];
  colorIndex = (colorIndex + 1) % CURSOR_COLORS.length;
  return color;
};
  // ==================== CANVAS INITIALIZATION ====================
  useEffect(() => {
    const canvas = new Canvas(canvasRef.current, {
      backgroundColor: '#f0f0f0',
      selection: true,
    });

    const socket = socketRef.current

    fabricCanvasRef.current = canvas

    socket.on('canvas-state', (state) => {
      if (canvas && state) {
        console.log('Loading initial canvas state');
        canvas.loadFromJSON(state, () => {
          canvas.backgroundColor = '#f0f0f0';

          // Ensure objects are not selectable/evented if a tool is active
          const tool = activeToolRef.current;
          if (tool !== 'select') {
            canvas.getObjects().forEach(obj => {
              obj.selectable = false;
              obj.evented = false;
            });
          }
          canvas.renderAll();
        });
      }
    })

    socket.on('canvas-update', (update) => {
      console.log("Received update:", update);
      handleRemoteCanvasUpdate(update);
    });
    
    socket.on('cursor-move', ({ userId, name, x, y }) => {
        if (!canvas || !socketRef.current) return;

        // Ignore your own cursor
        if (userId === socketRef.current.id) return;

        // --- Get or Create Cursor Group ---
        let cursorGroup = remoteCursorsRef.current[userId];

        if (!cursorGroup) {
            // --- Create New Cursor Group ---
            console.log(`Creating cursor for new user: ${name} (${userId})`);

            const cursorColor = getNextCursorColor();

            // Create the cursor circle
            const cursorShape = new Circle({
                radius: 6,
                fill: cursorColor,
                stroke: 'rgba(255,255,255,0.8)', // Semi-transparent white stroke
                strokeWidth: 2,
                originX: 'center',
                originY: 'center',
            });

            // Create the username text label
            const nameLabel = new Text(name || '...', { // Use username or '...'
                fontSize: 12,
                fill: '#333', // Dark text color
                originX: 'center',
                originY: 'bottom', // Position text above the circle
                top: -10, // Offset above the circle's center
                // Optional: Add a subtle background for readability
                // backgroundColor: 'rgba(255, 255, 255, 0.7)',
                // padding: 2,
            });

            // Create the Group
            cursorGroup = new Group([cursorShape, nameLabel], {
                left: x,
                top: y,
                selectable: false, // Non-interactive
                evented: false,
                objectCaching: false, // Good for frequently moving objects
                excludeFromExport: true
            });

            // Add to canvas and store in ref
            canvas.add(cursorGroup);
            remoteCursorsRef.current[userId] = cursorGroup;

        } else {
            // --- Update Existing Cursor Group ---
            // Animate the group's position
            cursorGroup.animate({ left: x, top: y }, {
                duration: 100, // Slightly longer duration for smoother feel
                onChange: canvas.renderAll.bind(canvas),
                easing: util.ease.easeOutQuad
            });
            // Bring to front to avoid objects drawing over it (optional)
            canvas.bringToFront(cursorGroup);
        }

        // Always render after create or update (if not animating)
        if (!cursorGroup.isAnimating) {
          canvas.renderAll();
        }
    });
    
    socket.on('user-left', (userWhoLeft) => {
        console.log(`User left: ${userWhoLeft.username} (${userWhoLeft.id})`);
        
        toast.info(`${userWhoLeft.username} left the room.`);

        // --- ALSO remove their cursor if you have the cursor logic ---
        const canvas = fabricCanvasRef.current; // Assuming you pass this ref down or handle cursors here
        if (canvas && remoteCursorsRef.current && remoteCursorsRef.current[userWhoLeft.id]) {
             console.log(`Removing cursor for user: ${userWhoLeft.id}`);
             canvas.remove(remoteCursorsRef.current[userWhoLeft.id]);
             delete remoteCursorsRef.current[userWhoLeft.id];
             canvas.renderAll();
        }
    });

    const resizeCanvas = () => {
      canvas.setDimensions({
        width: window.innerWidth * 0.9,
        height: window.innerHeight * 0.8,
      });
      canvas.renderAll();
    };

    resizeCanvas();

    window.addEventListener('resize', resizeCanvas);

    return () => {
      window.removeEventListener('resize', resizeCanvas);
      canvas.dispose();
      if (socketRef.current) {
        socketRef.current.off('canvas-state');
        socketRef.current.off('canvas-update');
        socketRef.current.off('cursor-move');
        socketRef.current.off('user-left');
      }
    };
  }, [roomId , username]);

  // Helper to generate unique IDs
  const generateId = () => {
    return uuidv4();
  };

  // ==================== TOOL CONFIGURATION ====================
  useEffect(() => {
    const canvas = fabricCanvasRef.current;
    if (!canvas) return;

    removeAllCanvasListeners(canvas);

    const handleMouseMove = (options) => {
        const currentRoomId = roomId; // Get roomId from closure
        const pointer = canvas.getPointer(options.e);
        const now = Date.now();

        if (now - cursorLastSentTimeRef.current > CURSOR_THROTTLE_INTERVAL) {
          if(socketRef.current) {  
          socketRef.current.emit('cursor-move', {
                roomId:roomId,
                userId: socketRef.current.id,
                x: pointer.x,
                y: pointer.y,
                name:username
            });
            cursorLastSentTimeRef.current = now;
          }
        }
    };

    canvas.on('mouse:move', handleMouseMove);

    canvas.on('object:modified', (e) => {
      if (e.target && socketRef.current) {
        socketRef.current.emit('canvas-update', {
          roomId,
          update: { action: 'modify', object: e.target.toJSON(['id']) }
        });
      }
    });
    canvas.on('text:editing:exited', (e) => {
      if (e.target && socketRef.current) {
        socketRef.current.emit('canvas-update', {
          roomId,
          update: { action: 'modify', object: e.target.toJSON(['id']) }
        });
      }
    });

    switch (activeTool) {
      case 'select':
        setupSelectTool(canvas);
        break;
      case 'text':
        setupTextTool(canvas);
        break;
      case 'pencil':
        setupPencilTool(canvas, strokeColor, strokeWidth);
        break;
      case 'eraser':
        setupEraserTool(canvas);
        break;
      case 'line':
      case 'rectangle':
      case 'circle':
        setupShapeTool(canvas, activeTool, strokeColor, fillColor, strokeWidth);
        break;
      default:
        break;
    }
  }, [activeTool, strokeColor, fillColor, strokeWidth, fontFamily, fontSize]);

  // ==================== PROPERTY SYNCING ====================
  useEffect(() => {
    const canvas = fabricCanvasRef.current;
    if (!canvas) return;

    const activeObject = canvas.getActiveObject();
    if (!activeObject) return;

    const updateObjectProperties = (obj) => {
      if (!obj) return;

      if (obj.type === 'i-text') {
        obj.set({
          fill: strokeColor,
          fontFamily: fontFamily,
          fontSize: parseInt(fontSize, 10)
        });
      } else if (obj.type === 'line') {
        obj.set({
          stroke: strokeColor,
          strokeWidth: parseInt(strokeWidth, 10)
        });
      } else {
        obj.set({
          fill: fillColor,
          stroke: strokeColor,
          strokeWidth: parseInt(strokeWidth, 10)
        });
      }
    };

    if (activeObject.type === 'activeSelection') {
      activeObject.forEachObject(updateObjectProperties);
    } else {
      updateObjectProperties(activeObject);
    }

    canvas.renderAll();

    if (socketRef.current) {
      socketRef.current.emit('canvas-update', {
        roomId,
        update: { action: 'modify', object: activeObject.toJSON(['id']) }
      });
    }

  }, [strokeColor, fillColor, strokeWidth, fontFamily, fontSize]);

  // Helper to handle incoming changes from other users
  const handleRemoteCanvasUpdate = (update) => {
    if (!update || !update.action) return;

    const canvas = fabricCanvasRef.current;
    if (!canvas) return;

    if (update.action === 'add') {
      if (!update.object) return;

      console.log("Attempting to add object:", update.object);

      // Fabric v5 way - use fabric.util.enlivenObjects
      fabric.util.enlivenObjects([update.object], (enlivenedObjects) => {
        console.log("Enliven callback SUCCESS!");
        if (enlivenedObjects && enlivenedObjects[0]) {
          const newObj = enlivenedObjects[0];
          if (activeToolRef.current !== 'select') {
            newObj.selectable = false;
            newObj.evented = false;
          }
          canvas.add(newObj);
          canvas.renderAll();
          console.log("Object successfully added to canvas!");
        }
      });
    }
    else if (update.action === 'modify') {
      if (!update.object) return;
      const obj = canvas.getObjects().find((o) => o.id === update.object.id);
      if (obj) {
        obj.set(update.object);
        obj.setCoords();
        canvas.renderAll();
      }
    }
    else if (update.action === 'remove') {
      if (!update.object || !update.object.id) return;
      const obj = canvas.getObjects().find((o) => o.id === update.object.id);
      if (obj) {
        canvas.remove(obj);
        canvas.renderAll();
      }
    }
    else if (update.action === 'clear') {
      canvas.clear();
      canvas.backgroundColor = '#f0f0f0';
      canvas.renderAll();
    }
  }

  // ==================== TOOL SETUP FUNCTIONS ====================
  const setupTextTool = (canvas) => {
    canvas.isDrawingMode = false;
    canvas.selection = false;
    canvas.getObjects().forEach(obj => {
      obj.selectable = true;
      obj.evented = true;
    });

    const addText = (event) => {
      const pointer = canvas.getPointer(event.e);

      const text = new IText('Type here', {
        left: pointer.x,
        top: pointer.y,
        fontFamily: fontFamily,
        fontSize: parseInt(fontSize, 10),
        fill: strokeColor,
        selectable: true,
        id: generateId()
      });

      canvas.add(text);
      canvas.setActiveObject(text);
      text.enterEditing();

      canvas.off('mouse:down', addText);
      setActiveTool('select');

      if (socketRef.current) {
        socketRef.current.emit('canvas-update', {
          roomId,
          update: { action: 'add', object: text.toJSON(['id']) }
        });
      }
      console.log('Text object added');
    };

    canvas.on('mouse:down', addText);
  };

  const setupSelectTool = (canvas) => {
    canvas.isDrawingMode = false;
    canvas.selection = true;
    canvas.getObjects().forEach(obj => {
      obj.selectable = true;
      obj.evented = true;
    });
  };

  const setupPencilTool = (canvas, color, width) => {
    canvas.isDrawingMode = true;
    canvas.selection = false;

    canvas.freeDrawingBrush = new PencilBrush(canvas);
    canvas.freeDrawingBrush.color = color;
    canvas.freeDrawingBrush.width = parseInt(width, 10);

    canvas.getObjects().forEach(obj => {
      obj.selectable = false;
      obj.evented = false;
    });

    canvas.on('path:created', (e) => {
      e.path.set('id', generateId());

      socketRef.current.emit('canvas-update', {
        roomId,
        update: { action: 'add', object: e.path.toJSON(['id']) }
      });

      console.log('Path object added');
    });
  };

  const setupEraserTool = (canvas) => {
    canvas.isDrawingMode = false;
    canvas.selection = false;

    canvas.getObjects().forEach(obj => {
      obj.selectable = true;
      obj.evented = true;
    });

    canvas.on('mouse:down', (event) => {
      if (event.target) {
        const removedObject = event.target;
        canvas.remove(removedObject);

        if (socketRef.current) {
          socketRef.current.emit('canvas-update', {
            roomId,
            update: { action: 'remove', object: { id: removedObject.id } }
          });
        }
        console.log('Object erased');
      }
    });
  };

  const lastSentTimeRef = useRef(0);
  const THROTTLE_INTERVAL = 50;

  const setupShapeTool = (canvas, tool, strokeColor, fillColor, strokeWidth) => {
    canvas.isDrawingMode = false;
    canvas.selection = false;

    canvas.getObjects().forEach(obj => {
      obj.selectable = false;
      obj.evented = false;
    });

    canvas.on('mouse:down', (event) => {
      const pointer = canvas.getPointer(event.e);

      drawingState.current.isDrawing = true;
      drawingState.current.startX = pointer.x;
      drawingState.current.startY = pointer.y;

      const shape = createShape(tool, pointer.x, pointer.y, strokeColor, fillColor, strokeWidth);

      if (shape) {
        drawingState.current.currentShape = shape;
        canvas.add(shape);

        if (socketRef.current) {
          socketRef.current.emit('canvas-update', {
            roomId,
            update: { action: 'add', object: shape.toJSON(['id']) }
          });
        }
        lastSentTimeRef.current = Date.now();
      }
    });

    canvas.on('mouse:move', (event) => {
      if (!drawingState.current.isDrawing) return;

      const now = Date.now();
      const timeSinceLastSent = now - lastSentTimeRef.current;

      const pointer = canvas.getPointer(event.e);
      updateShape(
        tool,
        drawingState.current.currentShape,
        pointer.x,
        pointer.y
      );
      canvas.renderAll();

      if (timeSinceLastSent > THROTTLE_INTERVAL) {
        if (socketRef.current && drawingState.current.currentShape) {
          socketRef.current.emit('canvas-update', {
            roomId,
            update: { action: 'modify', object: drawingState.current.currentShape.toJSON(['id']) }
          });
        }
        lastSentTimeRef.current = now;
      }
    });

    canvas.on('mouse:up', () => {
      if (drawingState.current.currentShape) {
        const newShape = drawingState.current.currentShape;
        newShape.setCoords();

        if (socketRef.current) {
          socketRef.current.emit('canvas-update', {
            roomId,
            update: { action: 'modify', object: newShape.toJSON(['id']) }
          });
        }
        console.log('Shape drawing finished');
      }

      drawingState.current.isDrawing = false;
      drawingState.current.currentShape = null;
    });
  };

  // ==================== SHAPE CREATION & UPDATE ====================

  const createShape = (tool, x, y, strokeColor, fillColor, strokeWidth) => {
    const commonProps = {
      left: x,
      top: y,
      stroke: strokeColor,
      strokeWidth: parseInt(strokeWidth, 10),
      fill: tool === 'line' ? 'transparent' : fillColor,
      selectable: false,
      id: generateId()
    };

    switch (tool) {
      case 'line':
        return new Line([x, y, x, y], commonProps);
      case 'rectangle':
        return new Rect({ ...commonProps, width: 0, height: 0 });
      case 'circle':
        return new Circle({ ...commonProps, radius: 0 });
      default:
        return null;
    }
  };

  const updateShape = (tool, shape, currentX, currentY) => {
    if (!shape) return;

    const { startX, startY } = drawingState.current;

    switch (tool) {
      case 'line':
        shape.set({ x2: currentX, y2: currentY });
        break;

      case 'rectangle':
        const width = Math.abs(currentX - startX);
        const height = Math.abs(currentY - startY);

        shape.set({
          width: width,
          height: height,
          originX: currentX < startX ? 'right' : 'left',
          originY: currentY < startY ? 'bottom' : 'top',
        });

        break;

      case 'circle':
        const radiusX = Math.abs(currentX - startX) / 2;
        const radiusY = Math.abs(currentY - startY) / 2;
        const radius = Math.max(radiusX, radiusY);

        shape.set({
          radius: radius,
          originX: currentX < startX ? 'right' : 'left',
          originY: currentY < startY ? 'bottom' : 'top',
        });
        break;
      default:
        break;
    }
  };

  // ==================== UTILITY FUNCTIONS ====================

  const removeAllCanvasListeners = (canvas) => {
    canvas.off('mouse:down');
    canvas.off('mouse:move');
    canvas.off('mouse:up');
    canvas.off('path:created');
    canvas.off('object:modified');
    canvas.off('selection:cleared');
    canvas.off('text:editing:exited');
  };

  const handleClearCanvas = () => {
    const canvas = fabricCanvasRef.current;
    if (canvas) {
      canvas.clear();
      canvas.backgroundColor = '#f0f0f0';
      canvas.renderAll();

      if (socketRef.current) {
        socketRef.current.emit('canvas-update', {
          roomId,
          update: { action: 'clear', object: null }
        });
      }
      console.log('Canvas cleared');
    }
  };

  // ==================== RENDER ====================
  return (
    <div className="flex flex-col items-center justify-start min-h-screen bg-gray-100 p-4 gap-4">
      <h1 className="text-3xl font-bold">Simple Whiteboard</h1>

      <PropertiesBar
        strokeColor={strokeColor}
        fillColor={fillColor}
        strokeWidth={strokeWidth}
        onStrokeColorChange={setStrokeColor}
        onFillColorChange={setFillColor}
        onStrokeWidthChange={setStrokeWidth}
        onClearCanvas={handleClearCanvas}
        activeTool={activeTool}
        fontFamily={fontFamily}
        onFontFamilyChange={setFontFamily}
        fontSize={fontSize}
        onFontSizeChange={setFontSize}
      />

      <div className="flex w-full justify-center">
        <Toolbar activeTool={activeTool} onToolChange={setActiveTool} />
        <div className="ml-4 rounded-lg overflow-hidden">
          <canvas ref={canvasRef} />
        </div>
      </div>
    </div>
  );
};

export default Whiteboard;