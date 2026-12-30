# NuPhy Companion

[Open the web app](https://erimaru11.github.io/nuphy-companion/) · [Release notes](CHANGELOG.md) · [Report a problem](https://github.com/Erimaru11/nuphy-companion/issues/new/choose)

An independent, open-source editor for compatible NuPhy QMK/VIA keyboards. Use desktop Chrome or Edge and a USB data cable. No account, installation or firmware change is required for basic editing.

![Kick75 Windows keymap, key lighting and D3 side lights in dark mode](assets/companion-keymap.png)

*Kick75 demo with simulated device data. Side lights require the optional D3 test firmware.*

## Keyboard Health

Select a preview layout and open **Keyboard Health → Free test → Start test**. No WebHID permission, firmware change or USB cable is needed for this test. Use one keyboard at a time. Tap a suspect key 20 times and compare a nearby key. Press Esc to stop.

Amber flags same-key presses within 50 ms (with a release between them) or holds of at least 5 seconds. These are clues, not a hardware diagnosis. Browser auto-repeat is counted separately. Remapped keys and OS shortcuts can affect the map. Closing the panel clears the session.

**Switch Health Test** compares 30 taps on a selected key with 30 on a nearby key. Choose 20, 30, 50 or 80 ms. A higher threshold flags wider gaps. Rapid presses within a burst do not advance progress. Browser auto-repeat is excluded. Compare over USB before drawing conclusions.

For a wake check, open **Wake test** and select **Wake after 7 min** and start on Bluetooth. Keep the tab focused. Tap A once when prompted. The session log records the first observed key after idle and its release. Idle time does not establish sleep or measure physical wake latency. Use only test keys. The local text report includes key codes, up to 100 durations per key and the last 100 log events. For Kick75 D1–D3, compare USB readings before and after the test without restarting the keyboard. Counters cover the whole interval.

## First connection

1. Set the keyboard to wired mode. Close other keyboard tools.
2. Open the web app, choose **Connect keyboard** and grant access to your NuPhy. A single authorized keyboard may reconnect automatically. Connecting only reads settings.
3. Check the detected model and layout. If they differ from your keyboard, disconnect and [report the mismatch](https://github.com/Erimaru11/nuphy-companion/issues/new/choose).
4. Choose **Backups → Download keymap**. Keep the JSON file before editing.
5. In **Keymap**, choose a layer, click a key, select its new assignment and choose **Save key**. Writes take effect immediately. Undo covers the last edit until refresh.
6. In **Tester**, choose **Start test** and press keys. Escape stops the test. The browser reports US positions and can miss Fn or system shortcuts.

![Key tester highlighting WASD, the space bar and arrow keys](assets/companion-tester.png)

*Tester demo with simulated key presses.*

## Compatibility

![Air96 V2 layout preview and the seven available ANSI keyboard profiles](assets/companion-models.png)

| ANSI model | Evidence | Status |
| --- | --- | --- |
| Kick75 | Hardware checks and simulated reports | Beta |
| Air60 V2, Air75 V2, Air96 V2 | Simulated reports or layout checks | Experimental |
| Halo75 V2, Halo96 V2, Gem80 | Layout checks | Experimental |

Layouts use [NuPhy’s QMK definitions](https://github.com/nuphy-src/qmk_firmware/tree/nuphy-keyboards/keyboards/nuphy). Hardware revisions can differ. The editor supports VIA protocols 9–13 with a readable layer count. Special actions and layer switches are protected. Standard RGB Matrix controls vary by firmware. Use VIA for unsupported assignments or lighting effects.

Device configuration requires wired USB. ISO and NuPhyIO editing are outside this beta. Keyboard Health also works over Bluetooth. The website does not flash firmware.

## Restore a keymap

Choose **Backups → Open backup** and select a trusted Companion JSON from the same model. Check the change count before confirming. The app checks the USB product, protocol, layout matrix and layer count, requests a download of the current map and verifies writes individually. Keep the cable connected. An interruption may leave a partial restore. Full restoration has only been tested in simulation.

Backups include displayed keys across all layers. They exclude macros, encoder rotation, lighting and sleep preferences. A backup with different protected assignments cannot be restored by this editor.

## Firmware and updates

**[v0.1.0-beta and optional Kick75 D3 files](https://github.com/Erimaru11/nuphy-companion/releases/tag/v0.1.0-beta)**. D3 is experimental, only for the Kick75 ANSI QMK model. Read the hardware checks and recovery instructions before flashing. Use the web app with D3. The older local utility is a separate development tool.

The web app recognizes Kick75 diagnostic formats D1–D3. D1 exposes wireless history and sleep controls, D2 adds separate awake and sleep-flag readings, and D3 adds side lighting. A diagnostic format does not identify an exact build. Battery percentages are estimates. Status checks during sleep do not measure electrical current.

**Updates** shows project announcements shipped with the site. Firmware notices require a matching model and supported diagnostic format. There is no automatic check against the NuPhy catalog. See [testing notes and planned fixes](CHANGELOG.md).

## Privacy and feedback

The app keeps profiles and diagnostic history in this browser. Downloaded files remain on your device. **Quick guide → Download device details** creates an optional support file without keystrokes, serial numbers or keymaps. Review it before attaching it to a public issue.

## Build the web app

Run `node build-pages.js` from the repository root. Serve `.build/pages` on localhost or HTTPS. The static build uses an explicit file list and needs no package install.

Independent community project, unaffiliated with NuPhy. [GPL-2.0-or-later](LICENSE).
