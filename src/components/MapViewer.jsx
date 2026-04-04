import React, { useState, useEffect, useRef } from 'react';
import { Stage, Layer, Image as KonvaImage, Circle, Text } from 'react-konva';
import { Loader2 } from 'lucide-react';
import { generateHeatmapData } from '../utils/idw';

const MapViewer = ({ floorplan, selectedBssid, onNetworksUpdated }) => {
  const [image, setImage] = useState(null);
  const [measurements, setMeasurements] = useState([]);
  const [isScanning, setIsScanning] = useState(false);
  const [heatmapImage, setHeatmapImage] = useState(null);
  const stageRef = useRef(null);

  useEffect(() => {
    // Load the background image
    const img = new window.Image();
    img.src = `file://${floorplan.image_path}`;
    img.onload = () => {
      setImage(img);
    };
    img.onerror = (e) => {
      console.error("Failed to load map image:", img.src);
      alert("Failed to load floorplan image. Please ensure the absolute path is correct.");
    };
    
    // Load measurements
    loadMeasurements();
  }, [floorplan.id]);

  const loadMeasurements = async () => {
    if (window.electronAPI) {
      const data = await window.electronAPI.getMeasurements(floorplan.id);
      setMeasurements(data);
      
      // Update available networks
      const uniqueBssids = new Map();
      data.forEach(m => {
        m.wifiData.forEach(w => uniqueBssids.set(w.bssid, w.ssid || 'Hidden Network'));
      });
      if (onNetworksUpdated) {
        onNetworksUpdated(Array.from(uniqueBssids.entries()).map(([bssid, ssid]) => ({ bssid, ssid })));
      }
    }
  };

  useEffect(() => {
    if (image && measurements.length > 0 && selectedBssid) {
      updateHeatmap();
    } else {
      setHeatmapImage(null);
    }
  }, [measurements, selectedBssid, image]);

  const updateHeatmap = () => {
    if (!image) return;
    
    // Extract points for the selected network
    const points = measurements.map(m => {
      const net = m.wifiData.find(w => w.bssid === selectedBssid);
      let trueRssi = net ? net.rssi : 0; // 0% means missing network
      
      // Clean up the temporary dBm scans I accidentally recorded and turn them back to 0-100%
      if (trueRssi < 0) {
        trueRssi = (trueRssi + 100) * 2;
      }

      return {
        x: m.x,
        y: m.y,
        value: trueRssi
      };
    });

    // Don't render anything if the selected network isn't found at ANY point
    if (!points.some(p => p.value > -100)) {
      setHeatmapImage(null);
      return;
    }

    const { width, height } = image;
    
    // For performance, we generate IDW on a smaller canvas and scale it up or
    // just generate it in full resolution
    // Here we generate full resolution assuming average floorplans aren't massive.
    // If they are, scaling is needed. Let's do full for now.
    
    const idwData = generateHeatmapData(width, height, points);
    
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    const imageData = new ImageData(idwData, width, height);
    ctx.putImageData(imageData, 0, 0);
    
    const hmImg = new window.Image();
    hmImg.src = canvas.toDataURL();
    hmImg.onload = () => {
      setHeatmapImage(hmImg);
    };
  };

  const handleStageClick = async (e) => {
    if (isScanning) return;
    
    const stage = e.target.getStage();
    const pos = stage.getPointerPosition();
    const scale = stage.scaleX();
    const x = pos.x / scale;
    const y = pos.y / scale;

    setIsScanning(true);
    
    try {
      if (window.electronAPI) {
        const res = await window.electronAPI.scanWifi({
          floorplanId: floorplan.id,
          x,
          y
        });
        
        if (res.success) {
          await loadMeasurements();
        } else {
          alert('Scan failed: ' + res.error);
        }
      } else {
        // Mock for dev mode in browser
        setTimeout(() => {
          setIsScanning(false);
        }, 1000);
      }
    } catch (e) {
      console.error(e);
      alert('Error: ' + e.message);
    } finally {
      setIsScanning(false);
    }
  };

  const handleDeleteMeasurement = async (e, id) => {
    e.cancelBubble = true;
    if (e.evt) e.evt.preventDefault();
    
    if (window.confirm("Are you sure you want to remove this measurement point?")) {
      try {
        if (window.electronAPI && window.electronAPI.deleteMeasurement) {
          await window.electronAPI.deleteMeasurement(id);
          await loadMeasurements();
        }
      } catch (err) {
        console.error(err);
        alert('Error removing point: ' + err.message);
      }
    }
  };

  if (!image) return <div className="p-4 text-gray-500">Loading map...</div>;

  return (
    <div className="w-full h-full relative overflow-auto">
      {isScanning && (
        <div className="absolute top-4 right-4 bg-blue-600 text-white px-4 py-2 rounded shadow-lg flex items-center gap-2 z-10 animate-pulse">
          <Loader2 className="animate-spin" size={20} />
          <span>Scanning Wi-Fi (taking multiple samples)...</span>
        </div>
      )}
      
      {/* Container for Konva */}
      <Stage 
        width={image.width} 
        height={image.height}
        onClick={handleStageClick}
        style={{ cursor: isScanning ? 'wait' : 'crosshair' }}
      >
        <Layer>
          <KonvaImage image={image} opacity={0.6} />
          
          {heatmapImage && (
            <KonvaImage 
              image={heatmapImage} 
              opacity={0.7} 
              globalCompositeOperation="multiply"
            />
          )}

          {measurements.map(m => {
            const net = m.wifiData.find(w => w.bssid === selectedBssid);
            const isSelectedAvailable = net !== undefined;
            
            return (
              <React.Fragment key={m.id}>
                <Circle 
                  x={m.x} 
                  y={m.y} 
                  radius={8} 
                  fill={isSelectedAvailable ? '#10B981' : '#3B82F6'} 
                  stroke="#ffffff"
                  strokeWidth={2}
                  shadowColor="black"
                  shadowBlur={4}
                  shadowOpacity={0.5}
                  onContextMenu={(e) => handleDeleteMeasurement(e, m.id)}
                  onClick={(e) => handleDeleteMeasurement(e, m.id)}
                  onMouseEnter={e => {
                    e.target.getStage().container().style.cursor = 'pointer';
                  }}
                  onMouseLeave={e => {
                    e.target.getStage().container().style.cursor = isScanning ? 'wait' : 'crosshair';
                  }}
                />
                {isSelectedAvailable && (() => {
                  const displayRssi = net.rssi < 0 ? Math.round((net.rssi + 100) * 2) : net.rssi;
                  return (
                    <Text
                      x={m.x + 10}
                      y={m.y - 10}
                      text={`${displayRssi}%`}
                      fill="white"
                      fontSize={14}
                      fontFamily="sans-serif"
                      shadowColor="black"
                      shadowBlur={2}
                    />
                  );
                })()}
              </React.Fragment>
            );
          })}
        </Layer>
      </Stage>
    </div>
  );
};

export default MapViewer;
