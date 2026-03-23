import React from 'react';

const PropertiesBar = ({ 
  strokeColor,
  fillColor,
  strokeWidth,
  onStrokeColorChange,
  onFillColorChange,
  onStrokeWidthChange,
  onClearCanvas,
  activeTool,
  fontFamily,
  onFontFamilyChange,
  fontSize,
  onFontSizeChange,
}) => {

  // Updated visibility logic
  // 'select' is added to allow live-editing of selected objects
  const showStrokeColor = ['pencil', 'line', 'rectangle', 'circle', 'text', 'select'].includes(activeTool);
  const showFillColor = ['rectangle', 'circle', 'select'].includes(activeTool);
  const showStrokeWidth = ['pencil', 'line', 'rectangle', 'circle', 'select'].includes(activeTool);
  
  // New visibility logic for font controls
  const showFontControls = ['text', 'select'].includes(activeTool);

  // Dynamic label for the stroke color input
  const strokeLabel = 
    activeTool === 'text' ? 'Text Color:' :
    activeTool === 'select' ? 'Stroke/Text:' : 
    'Stroke:';

  return (
    <div className="flex items-center flex-wrap justify-center gap-4 p-2 bg-white border border-gray-300 rounded-lg shadow-md">
      
      {showStrokeColor && (
        <div className="flex items-center space-x-2">
          {/* Use the dynamic label */}
          <label htmlFor="stroke-color" className="text-sm font-medium text-gray-700">{strokeLabel}</label>
          <input
            id="stroke-color"
            type="color"
            value={strokeColor}
            onChange={(e) => onStrokeColorChange(e.target.value)}
            className="w-8 h-8 rounded-md border-2 border-gray-300 cursor-pointer"
          />
        </div>
      )}

      {showFillColor && (
        <div className="flex items-center space-x-2">
          <label htmlFor="fill-color" className="text-sm font-medium text-gray-700">Fill:</label>
          <input
            id="fill-color"
            type="color"
            value={fillColor}
            onChange={(e) => onFillColorChange(e.target.value)}
            className="w-8 h-8 rounded-md border-2 border-gray-300 cursor-pointer"
          />
        </div>
      )}

      {showStrokeWidth && (
        <div className="flex items-center space-x-2">
          <label htmlFor="stroke-width" className="text-sm font-medium text-gray-700">Width:</label>
          <input
            id="stroke-width"
            type="range"
            min="1"
            max="50"
            value={strokeWidth}
            onChange={(e) => onStrokeWidthChange(e.target.value)}
            className="cursor-pointer w-24"
          />
          <span className="text-sm w-8 text-center">{strokeWidth}px</span>
        </div>
      )}

      {/* ================================== */}
      {/* ===== NEW FONT CONTROLS ADDED ==== */}
      {/* ================================== */}
      {showFontControls && (
        <>
          {/* Font Family Dropdown */}
          <div className="flex items-center space-x-2">
            <label htmlFor="font-family" className="text-sm font-medium text-gray-700">Font:</label>
            <select
              id="font-family"
              value={fontFamily}
              onChange={(e) => onFontFamilyChange(e.target.value)}
              className="rounded-md border-gray-300 shadow-sm focus:border-indigo-300 focus:ring focus:ring-indigo-200 focus:ring-opacity-50"
            >
              <option value="Arial">Arial</option>
              <option value="Times New Roman">Times New Roman</option>
              <option value="Verdana">Verdana</option>
              <option value="Comic Sans MS">Comic Sans MS</option>
              <option value="Impact">Impact</option>
              <option value="Courier New">Courier New</option>
            </select>
          </div>

          {/* Font Size Input */}
          <div className="flex items-center space-x-2">
            <label htmlFor="font-size" className="text-sm font-medium text-gray-700">Size:</label>
            <input
              id="font-size"
              type="number"
              min="1"
              max="200"
              value={fontSize}
              onChange={(e) => onFontSizeChange(e.target.value)}
              className="w-16 rounded-md border-gray-300 shadow-sm text-center"
            />
            <span className="text-sm w-8 text-center">px</span>
          </div>
        </>
      )}
      {/* ================================== */}
      {/* ================================== */}


      <button
        onClick={onClearCanvas}
        className="px-4 py-2 bg-red-500 text-white rounded-md hover:bg-red-600 transition-colors duration-200"
        title="Clear Canvas"
      >
        Clear All
      </button>
    </div>
  );
};

export default PropertiesBar;