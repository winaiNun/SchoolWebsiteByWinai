import sys, os
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib import font_manager as fm
from matplotlib.patches import FancyBboxPatch, Ellipse

FONT_DIR = r"C:/Users/Lenovo/AppData/Local/Microsoft/Windows/Fonts"
for f in ["THSarabunNew.ttf", "THSarabunNew Bold.ttf"]:
    p = os.path.join(FONT_DIR, f)
    if os.path.exists(p):
        fm.fontManager.addfont(p)
plt.rcParams["font.family"] = "TH Sarabun New"
OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)

INK = "#1f2937"
BLUE = ("#dbeafe", "#1d4ed8")
GREEN = ("#dcfce7", "#15803d")
AMBER = ("#fef3c7", "#b45309")
PURPLE = ("#ede9fe", "#6d28d9")
GRAY = ("#f3f4f6", "#4b5563")
RED = ("#fee2e2", "#b91c1c")


def fig(w, h):
    f, ax = plt.subplots(figsize=(w, h), dpi=200)
    ax.set_xlim(0, w * 10)
    ax.set_ylim(0, h * 10)
    ax.axis("off")
    return f, ax


def box(ax, x, y, w, h, text, c=BLUE, fs=17, bold=False, r=1.2):
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle=f"round,pad=0,rounding_size={r}",
                                fc=c[0], ec=c[1], lw=1.6))
    ax.text(x + w / 2, y + h / 2, text, ha="center", va="center", fontsize=fs,
            color=INK, fontweight="bold" if bold else "normal", linespacing=1.0)


def arrow(ax, x1, y1, x2, y2, label=None, color="#374151", fs=14, both=False):
    ax.annotate("", xy=(x2, y2), xytext=(x1, y1),
                arrowprops=dict(arrowstyle="<|-|>" if both else "-|>", color=color, lw=1.4,
                                shrinkA=0, shrinkB=0))
    if label:
        ax.text((x1 + x2) / 2, (y1 + y2) / 2 + 1.2, label, ha="center", va="bottom",
                fontsize=fs, color="#374151",
                bbox=dict(fc="white", ec="none", pad=0.5))


def save(f, name):
    f.tight_layout(pad=0.2)
    f.savefig(os.path.join(OUT, name), dpi=200, facecolor="white")
    plt.close(f)


# 1) Architecture -------------------------------------------------------
f, ax = fig(10, 6)
ax.text(50, 57, "สถาปัตยกรรมระบบ (ข้อเสนอเบื้องต้น)", ha="center", fontsize=24, fontweight="bold", color=INK)
box(ax, 2, 38, 20, 11, "ผู้เยี่ยมชม\nผู้ปกครอง / นักเรียน / ชุมชน", GRAY, 16)
box(ax, 2, 18, 20, 11, "ผู้ดูแลระบบ / ครู\n(ล็อกอินหลังบ้าน)", GRAY, 16)
box(ax, 32, 26, 30, 20, "เว็บแอป Next.js\n(Vercel)\n\nหน้าเว็บสาธารณะ\n+ ระบบหลังบ้าน (CMS)", BLUE, 17, True)
box(ax, 72, 40, 26, 10, "Supabase Auth\nล็อกอิน / สิทธิ์", GREEN, 16)
box(ax, 72, 27, 26, 10, "Supabase Postgres\nข่าว บุคลากร เอกสาร", GREEN, 16)
box(ax, 72, 14, 26, 10, "Supabase Storage\nรูปภาพ ไฟล์ PDF", GREEN, 16)
box(ax, 32, 5, 30, 10, "บริการเสริม: Google Analytics,\nGoogle Maps, Facebook Page, LINE OA", AMBER, 15)
arrow(ax, 22, 43.5, 32, 40, "HTTPS")
arrow(ax, 22, 23.5, 32, 31, "HTTPS")
arrow(ax, 62, 42, 72, 45, both=True)
arrow(ax, 62, 36, 72, 32, both=True)
arrow(ax, 62, 30, 72, 19, both=True)
arrow(ax, 47, 26, 47, 15, both=True)
save(f, "01_architecture.png")

# 2) Use case ------------------------------------------------------------
f, ax = fig(10, 7)
ax.text(50, 67, "Use Case Diagram — ใครทำอะไรได้บ้าง", ha="center", fontsize=24, fontweight="bold", color=INK)
ax.add_patch(FancyBboxPatch((26, 3), 48, 60, boxstyle="round,pad=0,rounding_size=1.5", fc="#fafafa", ec="#9ca3af", lw=1.2, ls="--"))
ax.text(50, 60.5, "ระบบเว็บไซต์โรงเรียน", ha="center", fontsize=17, color="#6b7280")


def actor(x, y, name):
    ax.add_patch(plt.Circle((x, y + 5), 1.6, fc="white", ec=INK, lw=1.5))
    ax.plot([x, x], [y + 3.4, y - 0.5], color=INK, lw=1.5)
    ax.plot([x - 2.5, x + 2.5], [y + 2, y + 2], color=INK, lw=1.5)
    ax.plot([x, x - 2], [y - 0.5, y - 3.5], color=INK, lw=1.5)
    ax.plot([x, x + 2], [y - 0.5, y - 3.5], color=INK, lw=1.5)
    ax.text(x, y - 6, name, ha="center", fontsize=16, color=INK, fontweight="bold")


def uc(x, y, t, c=BLUE):
    ax.add_patch(Ellipse((x, y), 30, 5.6, fc=c[0], ec=c[1], lw=1.3))
    ax.text(x, y, t, ha="center", va="center", fontsize=15, color=INK)


actor(10, 46, "ผู้เยี่ยมชม")
actor(10, 16, "ครู / ผู้เขียนข่าว")
actor(90, 30, "ผู้ดูแลระบบ")
pub = [(54, "อ่านข่าว / ประกาศ"), (47.5, "ดูข้อมูลโรงเรียน / บุคลากร"), (41, "ดาวน์โหลดเอกสาร / ITA"), (34.5, "ดูแกลเลอรี / ปฏิทิน")]
staff = [(26, "เขียน / แก้ไขข่าว"), (19.5, "อัปโหลดรูป / ไฟล์")]
adm = [(13, "อนุมัติเผยแพร่ข่าว"), (6.5, "จัดการผู้ใช้ / ตั้งค่าเว็บ")]
for y, t in pub:
    uc(50, y, t, BLUE); ax.plot([13, 35], [46, y], color="#6b7280", lw=1)
for y, t in staff:
    uc(50, y, t, GREEN); ax.plot([13, 35], [16, y], color="#6b7280", lw=1)
for y, t in adm:
    uc(50, y, t, PURPLE); ax.plot([87, 65], [30, y], color="#6b7280", lw=1)
for y, _ in staff:
    ax.plot([87, 65], [30, y], color="#6b7280", lw=1, ls=":")
save(f, "02_usecase.png")

# 3) Sitemap -------------------------------------------------------------
f, ax = fig(11, 6)
ax.text(55, 57, "Sitemap — โครงสร้างหน้าเว็บ", ha="center", fontsize=24, fontweight="bold", color=INK)
box(ax, 45, 44, 20, 8, "หน้าแรก", BLUE, 19, True)
cols = [
    ("เกี่ยวกับโรงเรียน", ["ประวัติ / วิสัยทัศน์", "ผู้บริหาร / บุคลากร", "โครงสร้างการบริหาร"]),
    ("ข่าวสาร", ["ข่าวประชาสัมพันธ์", "ประกาศ / จัดซื้อจัดจ้าง", "กิจกรรม / แกลเลอรี"]),
    ("วิชาการ", ["หลักสูตร", "ปฏิทินการศึกษา", "ผลงานนักเรียน"]),
    ("ITA / OIT", ["ข้อมูลพื้นฐาน O1–O45", "รายงาน / แผนงาน", "ดาวน์โหลดเอกสาร"]),
    ("บริการ", ["รับสมัครนักเรียน", "ติดต่อ / แผนที่", "ลิงก์ระบบภายนอก"]),
]
w = 19.5; gap = 2.4; x0 = (110 - (5 * w + 4 * gap)) / 2
for i, (h, items) in enumerate(cols):
    x = x0 + i * (w + gap)
    box(ax, x, 31, w, 7, h, PURPLE, 17, True)
    ax.plot([55, 55], [44, 41], color="#374151", lw=1.3)
    ax.plot([x + w / 2, x + w / 2], [41, 38], color="#374151", lw=1.3)
    for j, it in enumerate(items):
        box(ax, x + 1, 22 - j * 8, w - 2, 6, it, GRAY, 14.5)
    ax.plot([x + w / 2, x + w / 2], [31, 28], color="#9ca3af", lw=1)
ax.plot([x0 + w / 2, x0 + 4 * (w + gap) + w / 2], [41, 41], color="#374151", lw=1.3)
save(f, "03_sitemap.png")

# 4) ER diagram ----------------------------------------------------------
f, ax = fig(10, 6.5)
ax.text(50, 62, "ER Diagram — โครงสร้างฐานข้อมูลหลัก", ha="center", fontsize=24, fontweight="bold", color=INK)


def table(x, y, name, fields, c=BLUE, w=22):
    h = 4.2 * (len(fields) + 1)
    ax.add_patch(FancyBboxPatch((x, y - h), w, h, boxstyle="round,pad=0,rounding_size=0.8", fc="white", ec=c[1], lw=1.5))
    ax.add_patch(FancyBboxPatch((x, y - 4.2), w, 4.2, boxstyle="round,pad=0,rounding_size=0.8", fc=c[0], ec=c[1], lw=1.5))
    ax.text(x + w / 2, y - 2.1, name, ha="center", va="center", fontsize=16, fontweight="bold", color=INK)
    for i, fl in enumerate(fields):
        ax.text(x + 1.2, y - 4.2 * (i + 1.5), fl, va="center", fontsize=14, color=INK)
    return (x, y, w, h)


table(3, 57, "users", ["id (PK)", "email", "full_name", "role: admin/editor", "created_at"], GREEN)
table(39, 57, "posts", ["id (PK)", "title, slug", "content, cover_url", "category_id (FK)", "author_id (FK)", "status: draft/pending/published", "published_at"], BLUE, 24)
table(76, 57, "categories", ["id (PK)", "name", "slug"], BLUE)
table(3, 27, "staff", ["id (PK)", "name, position", "department", "photo_url", "sort_order"], AMBER)
table(39, 22, "documents", ["id (PK)", "title, file_url", "ita_code (O1–O45)", "year, uploaded_by (FK)"], PURPLE, 24)
table(76, 33, "albums / photos", ["album: id, title, date", "photo: id, album_id", "photo: image_url"], GRAY)
table(76, 15, "pages / settings", ["key, value", "เช่น ชื่อโรงเรียน, โลโก้"], GRAY)
arrow(ax, 25, 48, 39, 48, "1 : N เขียน")
arrow(ax, 76, 48, 63, 48, "1 : N")
arrow(ax, 25, 35, 39, 15, "1 : N อัปโหลด")
save(f, "04_er.png")

# 5) Workflow ------------------------------------------------------------
f, ax = fig(11, 4.2)
ax.text(55, 39, "Workflow — ขั้นตอนเผยแพร่ข่าว", ha="center", fontsize=24, fontweight="bold", color=INK)
steps = [("ครูเขียนข่าว\n+ แนบรูป", GREEN), ("บันทึกร่าง\n(draft)", GRAY), ("ส่งขออนุมัติ\n(pending)", AMBER),
         ("ผู้ดูแลตรวจ", PURPLE), ("เผยแพร่\n(published)", BLUE), ("แชร์ FB / LINE\nอัตโนมัติ (ทางเลือก)", GRAY)]
w = 15; gap = 3.4; x0 = (110 - (6 * w + 5 * gap)) / 2
for i, (t, c) in enumerate(steps):
    x = x0 + i * (w + gap)
    box(ax, x, 16, w, 11, t, c, 15.5)
    if i < 5:
        arrow(ax, x + w, 21.5, x + w + gap, 21.5)
xr = x0 + 3 * (w + gap) + w / 2
xd = x0 + 1 * (w + gap) + w / 2
ax.annotate("", xy=(xd, 16), xytext=(xr, 16), arrowprops=dict(arrowstyle="-|>", color=RED[1], lw=1.4, connectionstyle="arc3,rad=-0.35"))
ax.text((xr + xd) / 2, 5.5, "ไม่อนุมัติ – ส่งกลับแก้ไขพร้อมหมายเหตุ", ha="center", fontsize=15, color=RED[1])
save(f, "05_workflow.png")

# 6) Gantt --------------------------------------------------------------
f, ax = plt.subplots(figsize=(10, 4.4), dpi=200)
tasks = [("ระยะ 0  วางแผน / เก็บความต้องการ", 0, 2, "#94a3b8"),
         ("ระยะ 1  ออกแบบ UI + ฐานข้อมูล", 2, 2, "#a78bfa"),
         ("ระยะ 2  หน้าเว็บสาธารณะ", 4, 3, "#60a5fa"),
         ("ระยะ 3  ระบบหลังบ้าน (CMS)", 6, 3, "#34d399"),
         ("ระยะ 4  ITA / เอกสาร / แกลเลอรี", 8, 2, "#fbbf24"),
         ("ระยะ 5  ทดสอบ + ย้ายข้อมูลเดิม", 10, 1.5, "#f87171"),
         ("ระยะ 6  เปิดใช้งาน + อบรมครู", 11.5, 0.5, "#fb923c")]
for i, (t, s, d, c) in enumerate(tasks):
    ax.barh(len(tasks) - 1 - i, d, left=s, color=c, edgecolor="white", height=0.6)
ax.set_yticks(range(len(tasks)))
ax.set_yticklabels([t[0] for t in reversed(tasks)], fontsize=16)
ax.set_xticks(range(0, 13))
ax.set_xticklabels([str(i) for i in range(0, 13)], fontsize=14)
ax.set_xlim(0, 12.2); ax.set_xlabel("สัปดาห์ที่", fontsize=15)
ax.grid(axis="x", color="#e5e7eb")
ax.set_axisbelow(True)
for s in ["top", "right", "left"]:
    ax.spines[s].set_visible(False)
ax.set_title("แผนเวลาโดยประมาณ (12 สัปดาห์)", fontsize=22, fontweight="bold", color=INK)
save(f, "06_gantt.png")
print("ok")
