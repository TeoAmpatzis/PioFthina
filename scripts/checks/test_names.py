"""Unit tests for scraper/names.py latin() / prepare() (Q6, B9 grouping batch 1), with real shop titles.
Run from the repo root: venv/Scripts/python scripts/checks/test_names.py"""
import sys

sys.path.insert(0, "scraper")
import names  # noqa: E402

ok = bad = 0


def expect(name, got, want):
    global ok, bad
    if got == want:
        ok += 1
        print("PASS", name)
    else:
        bad += 1
        print("FAIL", name, "\n   got ", got, "\n   want", want)


def call(fn, *args, **kw):
    """fn(*args) or the error as text, so one missing function fails its own tests only."""
    try:
        return fn(*args, **kw)
    except Exception as e:  # noqa: BLE001
        return f"ERROR {type(e).__name__}: {e}"


latin = lambda *a, **kw: call(lambda: names.latin(*a, **kw))
prepare = lambda t: call(lambda: names.prepare(t))

# --- 1. Greek look-alike capitals in a Latin token become Latin; Greek words stay Greek
expect("BestPrice 'Antec ΑΧ61 Elite': ΑΧ61 -> AX61, Greek words kept",
       latin("Antec ΑΧ61 Elite Black Midi Tower RGB με Πλαϊνό Παράθυρο"),
       "Antec AX61 Elite Black Midi Tower RGB με Πλαϊνό Παράθυρο")
expect("e-shop 'ΚΟΥΤΙ ΥΠΟΛΟΓΙΣΤΗ', 'ΜΑΥΡΟ' untouched",
       latin("DARKFLASH ΚΟΥΤΙ ΥΠΟΛΟΓΙΣΤΗ C285 (ΜΑΥΡΟ)"), "DARKFLASH ΚΟΥΤΙ ΥΠΟΛΟΓΙΣΤΗ C285 (ΜΑΥΡΟ)")

# --- 2. a word mixing Latin and Greek letters is a typo; "Ιι" alone = II
expect("BestPrice 'Uni Fan Ιnfinity' -> Infinity",
       prepare("Lian Li Uni Fan Ιnfinity SL Wireless"), "Lian Li Uni Fan Infinity SL Wireless")
expect("BestPrice 'NZXT F120 RGB Duο' -> Duo", prepare("NZXT F120 RGB Duο"), "NZXT F120 RGB Duo")
expect("Snif 'Hydroshift Ιι Lcd' -> II", prepare("Lian Li Hydroshift Ιι Lcd 360"), "Lian Li Hydroshift II Lcd 360")
expect("Greek words with no Latin letter stay Greek",
       prepare("Lian Li Unifan SL Reverse Ασύρματο 120mm Λευκό"), "Lian Li Unifan SL Reverse Ασύρματο 120mm Λευκό")

# --- 3. a Latin word glued to a Greek one is split
expect("Shopflix 'Midi Towerμε Πλαϊνό' -> 'Midi Tower με Πλαϊνό'",
       prepare("Gigabyte C500 Panoramic Stealth Gaming Midi Towerμε Πλαϊνό Παράθυρο"),
       "Gigabyte C500 Panoramic Stealth Gaming Midi Tower με Πλαϊνό Παράθυρο")
expect("prepare collapses whitespace", prepare("  Antec  ΑΧ61   Elite "), "Antec AX61 Elite")

# --- 4. boards keep the capitals-only pass (normalize_mobo's behaviour before Q6)
expect("latin(mixed=False): Snif 'Asus Τuf B650E-PLUS' unchanged",
       latin("Asus Τuf B650E-PLUS", mixed=False), "Asus Τuf B650E-PLUS")
expect("latin(mixed=False): 'Χ870' -> X870, 'WiFi ΙΙ' -> II, '(ΜΤΧ)' -> MTX",
       latin("Gigabyte Χ870 Eagle WiFi ΙΙ (ΜΤΧ)", mixed=False), "Gigabyte X870 Eagle WiFi II (MTX)")

# --- junk vendors: a size, a form word or a part number is no vendor; "1stPlayer" is one
for v, want in (("Mini", False), ("Midi", False), ("Full", False), ("ATX", False), ("Tower", False), ("120mm", False),
                ("12cm", False), ("9,2cm", False), ("DK352", False), ("GC-625-PRO", False), ("1stPlayer", True),
                ("1stCOOL", True), ("4world", True), ("Lian", True), ("Be", True)):
    expect(f"valid_vendor({v!r})", names.valid_vendor(v), want)

# --- makers a shop broke, abbreviated or misspelled (real titles, data of 2026-12-27)
import normalize_ram, normalize_psu  # noqa: E402
for title, want in (
    ("Desktop GSkill Aegis 16GB DDR3 1600MHz", "G.Skill"), ("Laptop TeamGroup Elite LV 8GB DDR3 1600MHz", "TeamGroup"),
    ("RAM GoldKey 4GB 1600MHz DDR3", "GoldKey"), ("Server HP Smart Memory Kit 16GB 2666Mhz", "HP"), ("Memory 2GB DDR3", "Memory"), ("Server Memory Module MICRON DDR5 16GB", "Micron"),
    ("SODIMM DDR2 1GB 533 MHz", "SODIMM"), ("Good8GB 2400MHz DImm DDR4 CL17 GR2400D464L17S/8G 8GB", "Goodram"),
    ("GoodGR2400D464L17/16G 16GB 2400MHz DImm DDR4 CL17", "Goodram"), ("Good RAM Rival DDR5 με Module 1x16GB", "Goodram"),
    ("GoodIRDM Pro 8GB 3600MHz DIMM DDR4", "Goodram"), ("Goodram IRDM X 16GB DDR4", "Goodram"),
    ("Kingston16GB 2666MHz DDR4 SO-DImm CL19 KCP426SS8/16 16GB", "Kingston"), ("SP016GBLFU266X02 DDR4 16GB 2666MHz (1x16)", "Silicon Power"),
    ("Afo 8GB DDR3 AFSD38CK1P", "Afox"), ("Core Parts DDR2 με Module 1x2GB", "CoreParts"), ("Major MMKN135-16GB 16GB DDR4", "CoreParts"),
    ("Innovation 16GB (1X16GB) DDR4 RAM 2666MHz", "Innovation IT"), ("InnovationIT 16GB DDR4", "Innovation IT"),
    ("Innovation IT Inno16G26662GS 16GB DDR4", "Innovation IT"), ("Pat Says Now Viper Venom 8GB DDR5", "Patriot"),
    ("MMI1022/2GB 2GB DDR3", "MMI1022/2GB"), ("Origin Storage 8GB DDR3 OM8G31600SO2RX8NE135", "Origin Storage"), ("AGi TurboJet 32GB DDR5", "AGI"),
):
    expect(f"RAM maker of {title[:40]!r}", normalize_ram.vendor_of(title), want)
# A PSU's maker is part of its product key on the site (src/lib/psuProduct.ts): only a spelling with the same letters may change.
for title, want in (("Bequiet Pure Power 13 M 650W", "be quiet!"), ("Be Quiet! System Power 11 650W", "be quiet!"), ("Power On PS-450 450W", "Power On")):
    expect(f"PSU maker of {title[:40]!r}", normalize_psu.vendor_of(title), want)
for title, want in (
    ("Darflash Ft418 Pro", ("Darkflash", "Ft418 Pro")), ("ARMAGG. MICRO ATX CASE", ("Armaggeddon", "MICRO ATX CASE")), ("SUPER CASE AR17A", ("Supercase", "AR17A")),
    ("RACKMOUNT CASE 2U SILVERSTONE RM21-308", ("SilverStone", "RM21-308")), ("Monarch Pandora White", ("Monarch Gear", "Pandora White")),
    ("Monarch Gear Pandora White", ("Monarch Gear", "Pandora White")), ("Fractal Ridge PCIe 4.0", ("Fractal Design", "Ridge PCIe 4.0")),
    ("In Win BL641", ("In Win", "BL641")), ("NOCTA NF-A12X25 G2", ("Noctua", "NF-A12X25 G2")), ("SM SNK-P0047PD", ("Supermicro", "SNK-P0047PD")),
    ("CoolerMaster Master MasterFrame 360", ("Cooler Master", "MasterFrame 360")), ("Alpenfohn Brocken 4", ("Alpenfoehn", "Brocken 4")),
    ("Force G6", ("Supercase", "G6")), ("Supercase Force Case Fan 120mm", ("Supercase", "Force Case Fan 120mm")), ("KRUX Atron", ("Krux", "Atron")), ("BeQuiet Be Quiet Light Wings", ("be quiet!", "Light Wings")),
):
    expect(f"maker of {title!r}", names.split_vendor(names.fix_maker(title)), want)
    expect(f"maker_of({title!r})", names.maker_of(title), want[0])
expect("the model name keeps the title's words", names.split_vendor("Darflash Ft418 Pro"), ("Darflash", "Ft418 Pro"))

# --- connecting words left in a name (C12): they go, the key (letters and digits) never changes
for chip, want in (
    ("Genius 25307 με Wired", "Genius 25307 Wired"), ("Weibo RF6300 Standard με και για τα 2 Χέρια Wireless", "Weibo RF6300 Standard 2 Χέρια Wireless"), ("Trust Yavi Earbud Μοβ", "Trust Yavi Earbud Μοβ"), ("Hama S0468538 10 Εως 30 Ημερες", "Hama S0468538 10 Εως 30 Ημερες"),
    ("Noctua NA-HC8 . ΚΑΛΥΜΜΑ ΨΥΓΕΙΟΥ NH-U12A", "Noctua NA-HC8 ΚΑΛΥΜΜΑ ΨΥΓΕΙΟΥ NH-U12A"), ("Corsair PANORAMIC PANEL 4500X FRAME ( , )", "Corsair PANORAMIC PANEL 4500X FRAME"),
    ("Asus ROG GR701 HYPERION BTF , , EATX", "Asus ROG GR701 HYPERION BTF EATX"), ("Aula F805 7 Πλήκτρα", "Aula F805 7 Πλήκτρα"),
    ("Asus Flow Ζ13 13.4\"", "Asus Flow Ζ13 13.4\""), ("Lian Li O11 Vision", "Lian Li O11 Vision"), ("Μαύρο", "Μαύρο"),
):
    expect(f"tidy_label({chip!r})", names.tidy_label(chip), want)
    expect(f"same key for {chip!r}", names.model_key(names.tidy_label(chip)), names.model_key(chip))

print(f"\n{ok} passed, {bad} failed")
sys.exit(1 if bad else 0)
