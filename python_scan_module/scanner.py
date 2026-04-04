#!/usr/bin/env python3
import subprocess
import json
import time

def scan_networks_linux():
    networks = {}
    
    try:
        # Run nmcli: SSID, BSSID, SIGNAL, FREQ, CHAN
        # Warning: nmcli dev wifi list without rescan yes might return cached results.
        # But rescan forces hardware to scan. We'll rely on recent scans and implicit rescan.
        # Or better `nmcli -t -f SSID,BSSID,SIGNAL,FREQ,CHAN dev wifi --rescan yes`
        # Using --rescan yes may require root on some misconfigured systems, but standard is ok.
        result = subprocess.run(
            ['nmcli', '-t', '-f', 'SSID,BSSID,SIGNAL,FREQ,CHAN', 'dev', 'wifi', '--rescan', 'auto'],
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            check=True
        )
        
        for line in result.stdout.split('\n'):
            line = line.strip()
            if not line:
                continue
            
            # Since SSID can contain semicolons, we split from the right or handle carefully
            # But nmcli -t escapes separators. The separator is colon by default.
            # wait, -t uses colon (:), but what if BSSID has colons?
            # nmcli -t -f ... escapes colons in values with \:
            # Let's cleanly parse it.
            # actually better to use separator ~:  --terse is not perfectly stable unless separated well.
            pass
            
    except Exception as e:
        pass
        
    return networks

def reliable_scan_linux():
    # nmcli escapes : as \: in BSSID. We can avoid this by replacing colons in CLI or using a custom separator?
    # nmcli ignores fields that have \:. Let's parse character by character.
    aggregated_data = {}
    
    for i in range(5):
        # rescan takes time, we only rescan once or twice and then read.
        rescan_arg = 'yes' if i == 0 else 'no'
        try:
            cmd = ['nmcli', '-t', '-f', 'SSID,BSSID,SIGNAL,FREQ,CHAN', 'dev', 'wifi', 'list']
            if rescan_arg == 'yes':
                cmd.extend(['--rescan', 'yes'])
            else:
                cmd.extend(['--rescan', 'no'])
            
            result = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
            
            lines = result.stdout.strip().split('\n')
            for line in lines:
                if not line: continue
                # we know BSSID has colons. But the format is:
                # SSID:BSSID:SIGNAL:FREQ:CHAN
                # Since BSSID is MAC, it looks like AA\:BB\:CC\:DD\:EE\:FF
                # Wait, nmcli escapes normal colons. So we can split by `:` NOT preceded by `\`
                
                parts = []
                current_part = []
                escape = False
                for char in line:
                    if escape:
                        current_part.append(char)
                        escape = False
                    elif char == '\\':
                        escape = True
                    elif char == ':':
                        parts.append("".join(current_part))
                        current_part = []
                    else:
                        current_part.append(char)
                parts.append("".join(current_part))
                
                if len(parts) >= 5:
                    ssid = parts[0]
                    bssid = parts[1].replace('\\:', ':')
                    try:
                        rssi = int(parts[2])
                    except:
                        rssi = 0
                    freq = parts[3]
                    chan = parts[4]
                    
                    if bssid not in aggregated_data:
                        aggregated_data[bssid] = {
                            "ssid": ssid,
                            "bssid": bssid,
                            "rssi_list": [],
                            "frequency": freq,
                            "channel": chan
                        }
                    aggregated_data[bssid]["rssi_list"].append(rssi)
        except Exception as e:
            # Silently fail for one iteration
            pass
            
        time.sleep(1)

    # Calculate avg
    final_results = []
    for bssid, data in aggregated_data.items():
        if data["rssi_list"]:
            avg_rssi = sum(data["rssi_list"]) / len(data["rssi_list"])
            final_results.append({
                "ssid": data["ssid"],
                "bssid": data["bssid"],
                "rssi": avg_rssi,
                "frequency": data["frequency"],
                "channel": data["channel"]
            })
            
    return final_results

if __name__ == "__main__":
    # In the future, detect OS and use appropriate scan function
    results = reliable_scan_linux()
    print(json.dumps(results))
