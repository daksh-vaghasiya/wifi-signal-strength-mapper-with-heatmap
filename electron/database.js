import sqlite3 from 'sqlite3';
import path from 'path';
import fs from 'fs';

let db;

export function initDB(userDataPath) {
  const dbDir = path.join(userDataPath, 'db');
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }
  const dbPath = path.join(dbDir, 'wifimapper.sqlite');
  
  db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
      console.error('Error opening database', err);
    } else {
      console.log('Database connected at', dbPath);
      createTables();
    }
  });
}

function createTables() {
  db.serialize(() => {
    db.run(`
      CREATE TABLE IF NOT EXISTS Projects (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    db.run(`
      CREATE TABLE IF NOT EXISTS FloorPlans (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        project_id INTEGER,
        image_path TEXT NOT NULL,
        scale_factor REAL DEFAULT 1.0,
        FOREIGN KEY(project_id) REFERENCES Projects(id)
      )
    `);

    db.run(`
      CREATE TABLE IF NOT EXISTS Measurements (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        floorplan_id INTEGER,
        x REAL NOT NULL,
        y REAL NOT NULL,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(floorplan_id) REFERENCES FloorPlans(id)
      )
    `);

    db.run(`
      CREATE TABLE IF NOT EXISTS WifiData (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        measurement_id INTEGER,
        ssid TEXT,
        bssid TEXT,
        rssi REAL,
        frequency TEXT,
        channel TEXT,
        FOREIGN KEY(measurement_id) REFERENCES Measurements(id)
      )
    `);
  });
}

export function getProjects() {
  return new Promise((resolve, reject) => {
    db.all(`SELECT * FROM Projects ORDER BY created_at DESC`, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

export function createProject(name) {
  return new Promise((resolve, reject) => {
    db.run(`INSERT INTO Projects (name) VALUES (?)`, [name], function(err) {
      if (err) reject(err);
      else resolve({ id: this.lastID, name });
    });
  });
}

export function addFloorplan(projectId, imagePath, scaleFactor = 1.0) {
  return new Promise((resolve, reject) => {
    db.run(
      `INSERT INTO FloorPlans (project_id, image_path, scale_factor) VALUES (?, ?, ?)`,
      [projectId, imagePath, scaleFactor],
      function(err) {
        if (err) reject(err);
        else resolve({ id: this.lastID, projectId, imagePath, scaleFactor });
      }
    );
  });
}

export function getFloorplans(projectId) {
  return new Promise((resolve, reject) => {
    db.all(`SELECT * FROM FloorPlans WHERE project_id = ?`, [projectId], (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

export function getMeasurements(floorplanId) {
  return new Promise((resolve, reject) => {
    db.all(`
      SELECT m.*, w.ssid, w.bssid, w.rssi, w.frequency, w.channel 
      FROM Measurements m 
      LEFT JOIN WifiData w ON m.id = w.measurement_id 
      WHERE m.floorplan_id = ?
    `, [floorplanId], (err, rows) => {
      if (err) reject(err);
      else {
        // Group by measurement
        const measurements = {};
        for (const row of rows) {
          if (!measurements[row.id]) {
            measurements[row.id] = {
              id: row.id,
              x: row.x,
              y: row.y,
              timestamp: row.timestamp,
              wifiData: []
            };
          }
          if (row.bssid) {
            measurements[row.id].wifiData.push({
              ssid: row.ssid,
              bssid: row.bssid,
              rssi: row.rssi,
              frequency: row.frequency,
              channel: row.channel
            });
          }
        }
        resolve(Object.values(measurements));
      }
    });
  });
}

export function insertScanData(floorplanId, x, y, scanResults) {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      db.run('BEGIN TRANSACTION');
      db.run(
        `INSERT INTO Measurements (floorplan_id, x, y) VALUES (?, ?, ?)`,
        [floorplanId, x, y],
        function(err) {
          if (err) {
            db.run('ROLLBACK');
            return reject(err);
          }
          
          const measurementId = this.lastID;
          const stmt = db.prepare(`INSERT INTO WifiData (measurement_id, ssid, bssid, rssi, frequency, channel) VALUES (?, ?, ?, ?, ?, ?)`);
          
          for (const net of scanResults) {
            stmt.run([measurementId, net.ssid, net.bssid, net.rssi, net.frequency, net.channel]);
          }
          
          stmt.finalize((err2) => {
            if (err2) {
              db.run('ROLLBACK');
              reject(err2);
            } else {
              db.run('COMMIT', () => {
                resolve({ measurementId });
              });
            }
          });
        }
      );
    });
  });
}

export function deleteMeasurement(measurementId) {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      db.run('BEGIN TRANSACTION');
      db.run(`DELETE FROM WifiData WHERE measurement_id = ?`, [measurementId], function(err) {
        if (err) {
          db.run('ROLLBACK');
          return reject(err);
        }
        db.run(`DELETE FROM Measurements WHERE id = ?`, [measurementId], function(err2) {
          if (err2) {
            db.run('ROLLBACK');
            return reject(err2);
          }
          db.run('COMMIT', () => {
            resolve({ success: true });
          });
        });
      });
    });
  });
}
