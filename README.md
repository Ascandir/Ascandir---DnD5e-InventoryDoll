# Ascandir - DnD5e InventoryDoll

Ersetzt den Inventar-Reiter des dnd5e-Charakterbogens durch ein Inventar mit **Paperdoll**.

- **Foundry:** v14 (getestet mit 14.369.1)
- **System:** dnd5e 6.x (getestet mit 6.0.6)

## Installation

In Foundry unter *Module installieren* diesen Manifest-Link eintragen:

```
https://github.com/Ascandir/Ascandir---DnD5e-InventoryDoll/releases/latest/download/module.json
```

### Ansicht: Liste oder Raster

Über den Behältern schaltet jeder Spieler für sich zwischen **Liste** (klassische Zeilen) und **Raster** um; die Wahl bleibt gespeichert.
Im Raster sind Waffen, Behälter und „Nicht verstaut“ Kachelfelder (Menge unten rechts, Goldpunkt = eingestimmt, blauer Punkt = ausgerüstet, leere Felder zeigen freie Plätze bei Stückzahl-Behältern). Ein Klick wählt einen Gegenstand aus und zeigt rechts den **Detailbereich** mit Schaden, Wert, Gewicht, Anzahl, Ladungen, Fundort und Beschreibung sowie Knöpfen für Nutzen, Ausrüsten, Einstimmen und Bogen öffnen. Doppelklick benutzt den Gegenstand, Rechtsklick öffnet das Menü, Ziehen funktioniert wie in der Liste.

## Was das Modul macht

**Links – Paperdoll**
- Das Porträt des Charakters steht in der Mitte, die Ausrüstungs-Slots liegen darum herum, unten am Porträt die Rüstungsklasse.
- Gegenstand auf einen Slot ziehen = ausgerüstet. Mit der Maus darüberfahren zeigt den Tooltip wie im normalen Inventar, **Rechtsklick öffnet die Details des Gegenstands** (zum Bearbeiten), Alt + Rechtsklick löst den Tooltip als eigenes Fenster heraus. Umschalt + Rechtsklick = ablegen (landet im Primär-Behälter). Klick auf einen Gegenstand löst seine Aktion aus (z. B. Angriff), Strg + Klick öffnet ihn.
- Ausgerüstete Gegenstände erscheinen nur noch auf der Paperdoll, nicht mehr in der Liste rechts.
- **Hände & Waffensets:** Unten an der Figur liegen Haupt- und Nebenhand als große Slots, dazwischen die Knöpfe **I / II / III** für das aktive Set. In die Hände darf **jeder** Gegenstand aus dem Inventar (Waffe, Fackel, Trank – oder ein Stuhl). Zweihandwaffen belegen beide Hände (die Nebenhand zeigt sie blass an). Dieselbe Waffe darf in mehreren Sets liegen; eine Waffe auf einen Set-Knopf ziehen legt sie in dieses Set. Ist **Ascandir - Combat HUD** aktiv, sind es dieselben Waffensets wie im HUD.
- **Einstimmung:** Wer einen Gegenstand mit Einstimmungspflicht anlegt, stimmt sich automatisch ein, solange ein Platz frei ist. Wird er von der Paperdoll genommen, endet die Einstimmung. Ein kleines Sonnen-Symbol am Slot zeigt den Zustand (gold = eingestimmt, rot = fehlt).
- **Behälter-Slots** liegen rechts als einklappbare Leiste über den Behälterlisten. Rucksack & Co. hineinziehen; der erste Slot (★) ist der Primär-Behälter: Alles, was von der Paperdoll abgelegt wird, landet dort.
- **Köcher:** Liegt Munition in einem angebundenen Behälter, erscheint ein Auswahlfeld. Die gewählte Munition wird bei Fernkampfwaffen als Munition vorausgewählt.
- **Boden:** Gegenstand auf das Bodenfeld ziehen = neben dem eigenen Token ablegen (braucht *DAS · Loot & Trade*; alternativ gehen weiterhin *Ascandir - DnD5e Lootplacement* oder *Item Piles*).
- **Ausziehen:** Der Hemd-Knopf oben an der Paperdoll zieht alle Ausrüstung der Körper-Slots aus bzw. wieder an – sie bleibt auf der Paperdoll, zählt ausgezogen aber nicht zur Rüstungsklasse. Alt + Klick auf einen Slot zieht nur dieses Teil aus/an. Waffen und Behälter bleiben unverändert.
- Der Zauberstab-Knopf oben sortiert bereits ausgerüstete Gegenstände automatisch in passende Slots.
- Der Kisten-Knopf daneben sortiert alles unter **„Nicht verstaut“** in die bereits angebundenen Behälter – Primärbehälter zuerst und nur so weit, wie Platz ist. Gleichnamige Gegenstände werden im Behälter zu einem Stapel zusammengeführt; was nicht mehr passt, bleibt liegen.
- Wird ein Gegenstand in der Liste rechts ausgerüstet (Schild-Symbol), wandert er automatisch auf den passenden Slot – Waffen und Schilde werden **nie** automatisch in die Hände gelegt (weder über die Liste noch über den Zauberstab-Knopf), nur per Ziehen. Ist der Slot belegt, wird getauscht und das Alte landet im Primär-Behälter.
- **Slot erzwingen:** Mit **Shift** gedrückt kann man einen Gegenstand auf einen eigentlich unpassenden Slot ziehen – er gilt danach dauerhaft als dieser Slot-Typ. Standardmäßig darf das nur der SL; mit der SL-Einstellung „Spieler dürfen Slots per Shift erzwingen“ auch die Spieler.

**Rechts – Behälter**
- Traglast, Währung, Suche und Einstimmung bleiben wie im Standardbogen.
- Jeder angebundene Behälter erscheint als eigene, zuklappbare Liste mit Füllstand. Verbrauchsgüter lassen sich aus jedem Behälter direkt nutzen.
- Darunter die normale dnd5e-Liste für alles, was nicht verstaut ist.
- Gegenstände zwischen den Behältern hin- und herziehen verschiebt sie. Behälter selbst lassen sich an ihrem Kopf greifen und auf einen Behälter-Slot ziehen.
- Klick auf einen Gegenstand löst seine Aktion aus, Strg + Klick öffnet ihn.
- **Kampf:** Der SL schaltet pro Behälter (Faust-Symbol im Kopf), ob man im Kampf daran kommt. Aus gesperrten Behältern kann im Kampf nichts benutzt werden – auch nicht im Ascandir Combat HUD (ab v0.4.3).

**Seitenleiste:** Auf dem Inventar-Reiter wird die Seitenleiste eingeklappt (das Porträt ist ja in der Paperdoll). Auf allen anderen Reitern bleibt sie.

## Geldbörse (optional)

Der SL schaltet in den Moduleinstellungen (oder im Slot-Editor) **Geldbörsen verwenden** ein und legt fest, wie viele Münzen hineinpassen.

- Die normale Währung des Bogens verschwindet. Stattdessen zeigt das Inventar oben jede Geldbörse mit ihren Münzen und dem Füllstand.
- Eine Geldbörse ist ein Behälter. Der SL legt sie per Knopf an oder markiert einen beliebigen Behälter mit dem Münz-Symbol als Geldbörse. Die Kapazität kann er pro Geldbörse direkt im Bogen ändern.
- Geld, das von außen dazukommt oder abgeht (Belohnungen, Shops, andere Module), wird automatisch in die Geldbörsen gebucht. Passt nichts mehr hinein, gibt es eine Benachrichtigung und der Rest landet als **Münzhaufen** unter „Nicht verstaut“. Den Haufen kann man jemand anderem geben (beim Empfänger wandert er automatisch in die Geldbörse, soweit Platz ist) oder anklicken, um ihn später selbst einzupacken.
- Der SL legt im Slot-Editor fest, welche Münzsorten es gibt (z. B. ohne Elektrum). Münzen abgeschalteter Sorten werden in die übrigen umgerechnet – auch wenn sie von außen dazukommen.
- Beim Ein- bzw. Ausschalten fragt das Modul, ob die Münzen aller Charaktere in die Geldbörsen bzw. zurück in die normale Währung wandern sollen.

## Für den SL

*Spieleinstellungen → Moduleinstellungen → Ascandir - DnD5e InventoryDoll → Slots bearbeiten*

Oder direkt im Charakterbogen: Bogen in den Bearbeiten-Modus schalten, dann oben an der Paperdoll auf das **Zahnrad** klicken. Im Editor führt „Alle Moduleinstellungen“ zu den übrigen Einstellungen.

- Ein Layout für **alle** Charaktere.
- **Irgendwo auf die Figur klicken** legt genau dort einen neuen Slot an (die **+** zeigen freie Vorschläge). Slots lassen sich mit der Maus verschieben.
- Jeder Typ darf mehrfach vorkommen – z. B. ein zweiter Kopf- oder Rüstungs-Slot. Ob das Sinn ergibt, entscheidet der SL.
- Slot anklicken → **Slot-Typ** wählen (Kopf, Augen, Hals, Umhang, Rüstung, Kleidung, Handgelenke, Hände, Gürtel, Füße, Ring, Schmuckstück, Fokus, Wundersam), Beschriftung ändern oder Slot entfernen.
- Anzahl der Behälter-Slots einstellen.

Weitere Einstellungen: Spieler dürfen ausrüsten, Slot-Typen streng prüfen, Getragenes in der Liste ausblenden, Ablegen auf den Boden. **Halbe Bewegung bei nicht verstauten Gegenständen** (SL-Einstellung, standardmäßig aus): Liegt bei einem Charakter etwas unter „Nicht verstaut“ – auch ein loser Behälter oder Münzhaufen –, bekommt er den Zustand „Nicht verstaut“ mit Symbol am Token und dnd5e halbiert seine Bewegung. Sobald alles verstaut oder ausgerüstet ist, verschwindet der Zustand von selbst; kommt etwas Neues dazu (Looten, aus der Tasche nehmen), ist er sofort wieder da.

### Wie erkennt das Modul den Slot-Typ?

- Rüstung, Kleidung und Ringe über den dnd5e-Ausrüstungstyp.
- Wundersame Gegenstände haben in dnd5e keinen Slot-Typ. Sie werden am **Namen** erkannt (Deutsch und Englisch, z. B. *Umhang/Cloak*, *Stiefel/Boots*, *Amulett/Amulet*).
- Klappt das nicht: Als SL beim Ablegen auf den Slot die **Umschalttaste** gedrückt halten. Der Gegenstand merkt sich den Slot-Typ dauerhaft.
