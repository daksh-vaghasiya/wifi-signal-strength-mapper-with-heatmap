import { useState, useEffect } from 'react';
import { Wifi, Plus } from 'lucide-react';
import MapViewer from './components/MapViewer';

function App() {
  const [projects, setProjects] = useState([]);
  const [currentProject, setCurrentProject] = useState(null);
  const [floorplans, setFloorplans] = useState([]);
  const [currentFloorplan, setCurrentFloorplan] = useState(null);
  
  const [networks, setNetworks] = useState([]);
  const [selectedBssid, setSelectedBssid] = useState(null);

  const [promptDialog, setPromptDialog] = useState({ isOpen: false, type: '', value: '', callback: null, placeholder: '' });

  const customPrompt = (type, placeholder, callback) => {
    setPromptDialog({ isOpen: true, type, value: '', callback, placeholder });
  };

  useEffect(() => {
    loadProjects();
  }, []);

  const loadProjects = async () => {
    if (window.electronAPI) {
      const projs = await window.electronAPI.getProjects();
      setProjects(projs);
    }
  };

  const handleCreateProject = () => {
    customPrompt('Create Project', 'Enter project name:', async (name) => {
      if (name && window.electronAPI) {
        await window.electronAPI.createProject(name);
        loadProjects();
      }
    });
  };

  const loadFloorplans = async (projectId) => {
    if (window.electronAPI) {
      const fps = await window.electronAPI.getFloorplans(projectId);
      setFloorplans(fps);
    }
  };

  const handleSelectProject = (proj) => {
    setCurrentProject(proj);
    setCurrentFloorplan(null);
    loadFloorplans(proj.id);
  };

  const handleCreateFloorplan = () => {
    customPrompt('Add Floorplan', 'Enter absolute path to floorplan image:', async (imagePath) => {
      if (imagePath && currentProject && window.electronAPI) {
        await window.electronAPI.addFloorplan({
          projectId: currentProject.id,
          imagePath,
          scaleFactor: 1.0
        });
        loadFloorplans(currentProject.id);
      }
    });
  };

  const handleNetworksUpdated = (newNetworks) => {
    setNetworks(newNetworks);
    if (!selectedBssid && newNetworks.length > 0) {
      setSelectedBssid(newNetworks[0].bssid);
    }
  };

  return (
    <div className="flex h-screen bg-gray-900 text-white overflow-hidden font-sans">
      {/* Sidebar */}
      <div className="w-72 bg-gray-800 border-r border-gray-700 flex flex-col">
        <div className="p-4 border-b border-gray-700 flex items-center gap-2">
          <Wifi className="text-blue-400" />
          <h1 className="text-xl font-bold">Wi-Fi Mapper</h1>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          <div className="mb-6">
            <div className="flex justify-between items-center mb-2">
              <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">Projects</h2>
              <button onClick={handleCreateProject} className="p-1 hover:bg-gray-700 rounded transition">
                <Plus size={16} />
              </button>
            </div>
            <div className="space-y-1">
              {projects.map(p => (
                <button
                  key={p.id}
                  onClick={() => handleSelectProject(p)}
                  className={`w-full text-left px-3 py-2 rounded transition-colors ${currentProject?.id === p.id ? 'bg-blue-600 text-white' : 'hover:bg-gray-700 text-gray-300'}`}
                >
                  {p.name}
                </button>
              ))}
              {projects.length === 0 && <p className="text-xs text-gray-500">No projects yet.</p>}
            </div>
          </div>

          {currentProject && (
            <div className="mb-6">
              <div className="flex justify-between items-center mb-2">
                <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">Floorplans</h2>
                <button onClick={handleCreateFloorplan} className="p-1 hover:bg-gray-700 rounded transition">
                  <Plus size={16} />
                </button>
              </div>
              <div className="space-y-1">
                {floorplans.map(fp => (
                  <button
                    key={fp.id}
                    onClick={() => setCurrentFloorplan(fp)}
                    className={`w-full text-left px-3 py-2 rounded transition-colors ${currentFloorplan?.id === fp.id ? 'bg-blue-600 text-white' : 'hover:bg-gray-700 text-gray-300'}`}
                  >
                    Floorplan #{fp.id}
                  </button>
                ))}
                {floorplans.length === 0 && <p className="text-xs text-gray-500">No floorplans.</p>}
              </div>
            </div>
          )}

          {currentFloorplan && (
            <div className="mt-8">
              <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-2">Network Heatmaps</h2>
              <div className="space-y-2 mt-2">
                {networks.length === 0 ? (
                  <p className="text-xs text-gray-500 italic">No network data yet. Map a point first.</p>
                ) : (
                  networks.map(net => (
                    <button
                      key={net.bssid}
                      onClick={() => setSelectedBssid(net.bssid)}
                      className={`w-full text-left p-3 rounded-lg border text-sm transition shadow-sm ${
                        selectedBssid === net.bssid 
                          ? 'bg-blue-600/20 border-blue-500 text-white' 
                          : 'bg-gray-800 border-gray-700 text-gray-300 hover:border-gray-500 hover:bg-gray-700'
                      }`}
                    >
                      <div className="font-semibold truncate">{net.ssid}</div>
                      <div className="text-xs text-gray-400 font-mono mt-1 opacity-80">{net.bssid}</div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 bg-gray-950 relative">
        {currentFloorplan ? (
          <MapViewer 
            floorplan={currentFloorplan} 
            selectedBssid={selectedBssid}
            onNetworksUpdated={handleNetworksUpdated}
          />
        ) : (
          <div className="flex h-full items-center justify-center text-gray-500 flex-col gap-4">
            <Wifi size={64} className="opacity-20" />
            <p>Select a project and floorplan to start mapping.</p>
          </div>
        )}
      </div>

      {promptDialog.isOpen && (
        <div className="absolute inset-0 bg-black/60 flex items-center justify-center z-50">
          <div className="bg-gray-800 border border-gray-700 p-6 rounded-lg shadow-xl w-96 animate-fade-in">
            <h3 className="text-lg font-semibold mb-4 text-white">{promptDialog.type}</h3>
            <input 
              type="text" 
              className="w-full bg-gray-900 border border-gray-600 p-2 text-sm rounded text-white mb-4 focus:outline-none focus:border-blue-500"
              placeholder={promptDialog.placeholder}
              value={promptDialog.value}
              onChange={e => setPromptDialog({...promptDialog, value: e.target.value})}
              autoFocus
              onKeyDown={e => {
                if (e.key === 'Enter') {
                  promptDialog.callback(promptDialog.value);
                  setPromptDialog({ ...promptDialog, isOpen: false });
                } else if (e.key === 'Escape') {
                  setPromptDialog({ ...promptDialog, isOpen: false });
                }
              }}
            />
            <div className="flex justify-end gap-2">
              <button 
                onClick={() => setPromptDialog({ ...promptDialog, isOpen: false })}
                className="px-4 py-2 rounded text-sm text-gray-400 hover:text-white transition"
              >
                Cancel
              </button>
              <button 
                onClick={() => {
                  promptDialog.callback(promptDialog.value);
                  setPromptDialog({ ...promptDialog, isOpen: false });
                }}
                className="px-4 py-2 text-sm bg-blue-600 text-white rounded hover:bg-blue-500 transition shadow"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
