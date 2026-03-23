import React from 'react';

const Toolbar = ({ activeTool, onToolChange }) => {
  const tools = [
    { name: 'select', label: 'Select', icon: '🖱️' },
    { name: 'pencil', label: 'Pencil', icon: '✏️' },
    { name: 'line', label: 'Line', icon: '╲' },
    { name: 'rectangle', label: 'Rectangle', icon: '▭' },
    { name: 'circle', label: 'Circle', icon: '○' },
    { name: 'text', label: 'Text', icon: 'T' }, // <-- ADDED THIS LINE
    { name: 'eraser', label: 'Eraser', icon: '🧼' },
  ];

  return (
    <div className="flex flex-col p-2 space-y-2 bg-white border border-gray-300 rounded-lg shadow-md">
      {tools.map(({ name, label, icon }) => (
        <button
          key={name}
          onClick={() => onToolChange(name)}
          className={`px-3 py-2 rounded-md transition-colors duration-200 ${
            activeTool === name
              ? 'bg-blue-500 text-white'
              : 'bg-white text-gray-700 hover:bg-gray-200'
          }`}
          title={label}
        >
          {/* Using a larger font for the text icon to make it clearer */}
          <span style={{ fontSize: '1.25rem', fontWeight: 'bold' }}>
            {icon}
          </span>
        </button>
      ))}
    </div>
  );
};

export default Toolbar;