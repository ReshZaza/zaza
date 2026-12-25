# Landfill to Energy — 3D Engineering Experience

หน้าแรกเป็นเว็บไซต์ Storytelling พร้อมโมเดล 3D ที่หมุนอัตโนมัติและโฟกัสอุปกรณ์ตามการเลื่อนหน้า โดยซ่อนผนังอาคารเฉพาะในฉากนำเสนอเพื่อให้เห็นเครื่องจักรชัดเจน

- หน้าแรก: `index.html` — ภาพรวม 3 ช่วงหลัก โมเดล Cutaway ปุ่มเปิด/ปิดการหมุนอัตโนมัติ และลิงก์ Build your plant
- Build your plant: `build-plant.html` — เลือกเส้นทาง Gas Recovery หรือ Gas to Power แล้วไฮไลต์อุปกรณ์บนโมเดลและสำรวจทีละขั้น
- Engineering Lab: `experience.html` — โมเดลโรงงานพร้อมอาคาร ระบบสำรวจ เครื่องมือวิศวกรรม และปุ่ม CUTAWAY เพื่อเปิด/ปิดผนังอาคาร
- Process Tour: `experience.html?tour=1` — นำชม 8 ขั้นตอน แยกชิ้นส่วนเครื่องจักร และซ่อนผนังชั่วคราวระหว่างนำชมเพื่อไม่ให้บังกล้อง (คืนสภาพเมื่อจบหรือ Reset)

เว็บไซต์สาธิตกระบวนการผลิตพลังงานจากก๊าซหลุมฝังกลบขยะ (Landfill Gas to Energy) สำหรับการนำเสนอและการเรียนรู้เชิงวิศวกรรม

## สิ่งที่ทำได้

### โมเดลและสภาพแวดล้อม 3 มิติ
- หมุนมุมมอง ซูม และเปลี่ยนเป็นมุมมองด้านบน/ด้านข้าง
- ฉากหลักเน้นโถงโรงงานและเครื่องจักรกระบวนการ โดยลดสิ่งตกแต่งภายนอกเพื่อให้อุปกรณ์มองเห็นได้ชัด
- คลิกชุดอุปกรณ์เพื่อเปิดข้อมูลภาษาไทยและค่าจำลอง
- รายการอุปกรณ์และคู่มือขั้นตอนทำให้เลือกอ่านได้โดยไม่ต้องหาในโมเดลอย่างเดียว

### Exploded View และการตรวจชิ้นส่วน
- เลือกอุปกรณ์ก่อน แล้วกด “แยกชิ้นส่วนเพื่อสำรวจ”
- ชิ้นส่วนย่อยจะแยกออกจากชุดหลักเป็นกลุ่มที่เลือกได้
- คลิกชิ้นส่วนในฉากหรือในรายการเพื่ออ่านคำอธิบาย
- ใช้ปุ่ม X/Y/Z เพื่อหมุนชิ้นส่วนที่เลือกทีละ 15 องศา
- ใช้เมาส์ลาก/เลื่อนเพื่อหมุนมุมกล้องและซูมดูชิ้นส่วน

### เดินสำรวจโรงงานแบบ First-person / Third-person
- กดปุ่ม “เข้าโหมดสำรวจ” เพื่อเปลี่ยนจากภาพรวมเป็นโหมดควบคุมตัวละคร
- เลือกได้ทั้งมุมมองบุคคลที่ 1 (เห็นจากระดับสายตาตัวละคร) และบุคคลที่ 3 (เห็นตัวละครเต็มตัวพร้อมกล้องติดตาม)
- คลิกในฉากเพื่อจับเมาส์ แล้วใช้ W/A/S/D เดินตามทิศที่ตัวละครหันอยู่, เมาส์หมุนทิศ, Space กระโดด และ Shift วิ่ง
- กด V เพื่อสลับมุมมอง หรือกด 1 (บุคคลที่ 1) / 3 (บุคคลที่ 3); ปุ่มเลือกมุมมองอยู่มุมซ้ายบนของ HUD
- เล็งเครื่องจักรด้วยจุดกึ่งกลางหน้าจอแล้วกด E หรือปุ่ม “สำรวจเครื่องจักร” เพื่อเปิดข้อมูลเครื่องจักรที่อยู่ตรงหน้า
- กด Esc เพื่อปล่อยเมาส์ชั่วคราว และคลิกในฉากเพื่อกลับมาควบคุม; ใช้ “ออกจากโหมดเดิน” เพื่อกลับสู่มุมมองภาพรวม
- แผงด้านขวายังใช้งานได้ระหว่างเดิน จึงเปลี่ยนแท็บ “ทดลองค่า” และปรับค่าจำลองได้โดยไม่ออกจากโหมดเดิน

### ทดลองปรับค่าจำลอง
ปรับค่าต่อไปนี้ได้จากแถบ “ทดลองค่า”:
- อัตราการไหลก๊าซ (Nm³/h)
- สัดส่วนมีเทน (% CH₄)
- ความดันก๊าซ (kPa)
- ประสิทธิภาพเครื่องยนต์ (%)
- สัดส่วนก๊าซที่ส่งไป Flare (%)
- กำลังไฟฟ้าที่ใช้ภายในโรงงาน (Auxiliary Power, kW)

คำนวณกำลังไฟฟ้าโดยประมาณด้วยสมการ:
`Gross Power (kW) = Gas to Engine (Nm³/h) × CH₄ fraction × 9.94 (kWh/Nm³) × Electrical efficiency`
`Net Power (kW) = max(0, Gross Power − Auxiliary Power)`

ค่า Auxiliary Power เป็นค่าตั้งต้นที่ผู้ใช้ปรับได้เพื่อสาธิตการใช้ไฟฟ้าภายในโรงงาน ไม่ใช่ค่าที่อ่านจากอุปกรณ์จริง

อนุภาคการไหลของก๊าซ/ก๊าซ Flare/ไฟฟ้า และค่าที่แสดงในแผงอุปกรณ์จะอัปเดตตามค่าจำลอง

## อุปกรณ์หลัก
1. พื้นที่ฝังกลบและบ่อรวบรวมก๊าซ
2. ระบบท่อรวบรวมและควบคุมก๊าซ
3. Blower / Gas Booster
4. ชุดปรับปรุงคุณภาพก๊าซ (Knockout Drum, Filter, Gas Cooler, Drain)
5. Gas Flare
6. Gas Engine และ Generator
7. Transformer และระบบจำหน่ายไฟฟ้า

## เปิดใช้งานในเครื่อง
โปรเจกต์ใช้ Three.js 0.172.0 ผ่าน CDN และ ES modules ต้องเปิดผ่าน local web server เช่น:

```bash
python -m http.server 8000
```

จากนั้นเปิด `http://localhost:8000`

## หมายเหตุทางวิศวกรรม
โมเดลนี้เป็น **Conceptual Engineering Demonstration** ที่สร้างจาก procedural geometry ไม่ใช่ไฟล์ CAD สำหรับก่อสร้าง ไม่ใช่ P&ID ที่ผ่านการตรวจสอบ และไม่ใช่ process simulator ที่ผ่านการสอบเทียบ มิติ รูปร่าง ค่าตัวเลข และสมการเป็นเพียงตัวอย่างเพื่อการเรียนรู้

การออกแบบจริงต้องใช้ข้อมูลสำรวจหน้างาน องค์ประกอบก๊าซ ความชื้น/สิ่งปนเปื้อน load profile, datasheet เครื่องจักร การคำนวณด้านกระบวนการ เครื่องกล ไฟฟ้า โครงสร้าง และการตรวจสอบโดยวิศวกรผู้มีคุณสมบัติเหมาะสม

## External 3D assets
The site bundles selected environment models from **Low Poly City Kit** by Kayque Rotondo and Cláudia Dias Roxinol:
- Sanitary landfill, factory, gas station, electrical substation
- Passenger car, garbage truck
- Forest tile and linear park

The kit is released under **CC0 1.0**. Asset inventory and source links are in [ASSET_CREDITS.md](ASSET_CREDITS.md). These GLBs enrich the surroundings and site context; they do not represent detailed vendor-specific gas engines, blowers or process vessels.

## Technology
HTML · CSS · JavaScript ES modules · Three.js · OrbitControls · GLTFLoader · CSS2DRenderer


## REV 06 — Camera Spawn Fix และ Mecha Explorer
- แก้ตำแหน่งเริ่มต้นให้เกิดในช่องทางเดินโล่งภายใน Process Hall หันหน้าไปทางประตูทางเข้า ไม่เริ่มหันเข้ากำแพงด้านหลัง
- ปรับกล้องบุคคลที่สามให้ตามหลังในระยะที่ไม่ถอยทะลุกำแพง และปรับกล้องบุคคลที่หนึ่งให้ตรงระดับสายตา
- เพิ่มเกราะไหล่ แผ่นเกราะลำตัว/ต้นขา แผง Reactor ด้านหลัง และหางกลไกแบบข้อต่อที่เคลื่อนไหวตามท่าเดินให้ตัวละครสำรวจ

## REV 05 — Dual View Explorer และการเชื่อมต่อกระบวนการ
- เพิ่มปุ่มสลับมุมมองบุคคลที่ 1 และ 3 ขณะอยู่ในโหมดสำรวจ โดยใช้ yaw ของตัวละครเป็นฐานเดียวกันสำหรับการเดิน
- มุมมองบุคคลที่ 1 ใช้ตำแหน่งกล้องระดับสายตา ส่วนบุคคลที่ 3 ใช้กล้องตามหลังตัวละครและแสดงตัวละครทั้งตัว
- เพิ่มเส้นท่อก๊าซต่อเนื่องจาก Header → Blower → Gas Treatment → Gas Engine และท่อสาขาไป Flare รวมถึงสายส่งไฟจาก Generator ไป Transformer
- ขยายพื้นที่ Process Hall และเปิดทางเดินเชื่อมไปยังลาน Flare; เพิ่มขอบเขตชนแบบกรอบครอบรอบเครื่องจักรเพื่อไม่ให้ตัวละครเดินทะลุอุปกรณ์
- โมเดล GLB เมือง/อาคารภายนอกเป็นฉากแวดล้อมแยกจากอุปกรณ์กระบวนการ จึงไม่แสดงเป็นเครื่องจักรหลักผิดตำแหน่ง

## ข้อจำกัดของโหมดเดิน
ระบบเดินใช้การชนแบบกรอบครอบและพื้นระดับคงที่ตามโซน ไม่ใช่ physics engine เต็มรูปแบบ พื้นที่ภายในเครื่องจักรไม่ได้จำลองให้เดินเข้าไปในตัวถังจริง การตรวจอุปกรณ์เป็นการเล็งตามทิศที่ตัวละครหันอยู่


## REV 04 — Character Explorer, NPC และพื้นที่ภายใน
- โหมดสำรวจเป็นมุมมองบุคคลที่สาม มีตัวละครหุ่นยนต์ทรงมนุษย์แบบต้นฉบับ โทนขาวพร้อมแถบสีฟ้า ไม่ได้คัดลอกไฟล์ตัวละครจากเกม MECCHA CHAMELEON
- ตัวละครมีท่า Idle, เดิน, วิ่ง และกระโดดด้วย Space; ใช้ W/A/S/D เคลื่อนที่และเมาส์หมุนกล้อง
- เพิ่มอาคาร Process Hall ที่เดินเข้าได้ผ่านประตูเปิด มีพื้นทางเดิน โครงหลังคา เสา คาน ราวท่อ ระบบไฟส่องสว่าง แผงควบคุม โต๊ะซ่อมบำรุง และโซนเครื่องจักร
- เพิ่มรายละเอียดภายใน Knockout Drum, ไส้กรอง, รางหัวเทียน และท่อร่วมจ่ายก๊าซของเครื่องยนต์
- เพิ่ม NPC พนักงานสวมหมวกนิรภัยและเสื้อสะท้อนแสง ยืนตรวจวาล์ว ตรวจเครื่องจักร อ่านค่าที่แผงควบคุม และตรวจเช็กระบบ เป็นตัวประกอบฉาก ไม่ใช่ระบบ AI
- กด E เพื่ออ่านข้อมูลอุปกรณ์ที่เล็งอยู่; คลิกนอกฉากหรือกด Esc เพื่อปล่อยเมาส์ แล้วปรับแผงทดลองค่าด้านขวาได้
- การชนผนังและพื้นเป็นระบบแบบง่ายเพื่อการสาธิต ไม่ใช่ฟิสิกส์เกมหรือแบบจำลองอาคารก่อสร้างจริง


## REV 07 — Clean plant view and larger equipment
- ปรับกล้องภาพรวมให้ซูมเข้าใกล้โถงโรงงานมากขึ้น และซูมโฟกัสอุปกรณ์/ชิ้นส่วนได้ใกล้กว่าเดิม
- ขยายโมเดลกระบวนการทั้ง 7 ชุด 12% โดยไม่เปลี่ยนตำแหน่งฐานบนพื้น
- ลดองค์ประกอบฉากภายนอก เช่น เมือง อาคาร ต้นไม้ รถ และเนินฉากหลัง เพื่อไม่ให้แย่งจุดสนใจจากโรงงาน
- ตัดพร็อพภายในที่ไม่จำเป็น ลดจำนวนเสารั้ว และลด NPC เหลือพนักงาน 4 คน
- ซ่อนป้ายลอยในค่าเริ่มต้น แต่ยังเปิด/ปิดป้ายได้จากเครื่องมือป้ายชื่อ


## REV 08 — Walk camera orientation and restored surroundings
- แก้การคำนวณ quaternion ของกล้องเดินสำรวจให้ใช้ PerspectiveCamera โดยตรง เพราะแกนมองของ Camera กับ Object3D ต่างกัน ทำให้ภาพก่อนหน้าเหมือนมองสวนทิศเมื่อกดเดินและเลื่อนเมาส์
- คง W = เดินหน้า, S = ถอยหลัง, A/D = ซ้าย/ขวา; เมาส์ขวาหันขวาและเมาส์ขึ้นมองขึ้น โดยใช้ yaw/pitch ชุดเดียวกันกับตัวละคร
- นำถนน อาคาร ต้นไม้ พุ่มไม้ บ่อน้ำ และแนวภูเขากลับมารอบพื้นที่โรงงาน
- นำโมเดล GLB จาก CC0 Low Poly City Kit กลับมาใช้ ได้แก่ หลุมฝังกลบ โรงงาน สถานีก๊าซ สถานีไฟฟ้า สวน และกลุ่มต้นไม้
- เพิ่มรถยนต์และรถขยะบนถนน รวมถึงม้านั่ง ถังขยะ แปลงดอกไม้ และ NPC พนักงานภายนอก
- จัดของตกแต่งนอกแนวรั้ว เพื่อไม่ให้บังเครื่องจักรหลักและพื้นที่เดินสำรวจ


## REV 09 — Industrial campus rebuild and walk-axis correction
- ย้ายหลุมฝังกลบออกจาก Process Hall ไปยังลานรวบรวมก๊าซแยกทางฝั่งตะวันตก มีพื้นคอนกรีต แนวรั้ว และถนนบริการของตัวเอง
- ตัดวงแหวนสีน้ำตาลขนาดใหญ่ที่ลอยอยู่บนหลุมฝังกลบ เปลี่ยนเป็นชั้นหน้าตัดมวลขยะที่อ่านรูปทรงได้ง่ายขึ้น
- ขยายผังถนนรอบพื้นที่ให้รองรับโซนอุตสาหกรรมหลายส่วน พร้อมเพิ่มพื้นที่ธรรมชาติและสวนสาธารณะ
- เพิ่ม Tank Farm 6 ถังพร้อม catwalk, บันได, วาล์ว และท่อเชื่อม รวมทั้ง pipe rack และ switchgear yard
- เพิ่มโมเดล GLB ภายนอกแบบ CC0 ได้แก่โรงงาน โกดัง หอหล่อเย็น และไซโล พร้อม procedural fallback เมื่อ CDN ไม่พร้อม
- เพิ่มรถบนถนนรอบแคมปัส 6 คัน และคงพนักงานประกอบฉากในพื้นที่โรงงาน/สวน
- แก้การคำนวณทิศเดินให้ใช้แกนหน้า/ข้างของตัวละครโดยตรง และเริ่มหันเข้าด้านใน Process Hall เพื่อให้ W เดินเข้าหาเครื่องจักร ส่วน S ถอยออกทางประตู
- เพิ่มระยะกล้องภาพรวมให้เห็นแคมปัสทั้งพื้นที่มากขึ้น


## REV 10 — Clearer campus overview
- ซ่อนป้าย CSS2D ด้วย Object3D.visible โดยตรงเพื่อไม่ให้ CSS2DRenderer เปิดป้ายกลับมาเองทุกเฟรม
- ลดขนาดเนินฉากและย้ายไปตามขอบพื้นที่ เพื่อไม่ให้ก้อนภูมิประเทศบังโรงงานและโซนถังเก็บ
- เปลี่ยนอาคารรอบนอกให้เป็นอาคารสนับสนุนทรงเตี้ย แทนตึกทรงสูงที่รบกวนภาพรวม
- ย้ายโรงงาน/โกดัง GLB ไปอยู่นอก Tank Farm เพื่อไม่ให้ทับถังและชุดปั๊ม
- ปรับโทนหลังคาโถงผลิตให้สว่างขึ้น และเพิ่มมุมกล้อง FIT ให้เห็นผังพื้นที่ได้ดีขึ้น
- ปุ่มป้ายชื่อยังเปิดกลับมาได้เมื่อผู้ใช้ต้องการ


## REV 36 — Engineering QA, serviceable cutaways and net power

- เพิ่มช่องเปิดแบบ Cutaway ที่ Knockout Drum และ Gas Filter เพื่อให้เห็นชุด Demister, Inlet Baffle และ Filter Cartridge ภายใน
- แยก Demister/Baffle, วาล์วระบายใต้ Knockout และไส้กรอง Cartridge ให้เลือกและแยกชิ้นส่วนได้
- ปรับฐานรองรับท่อเมนให้มีเสารองรับลงถึงพื้น Base Plate, Anchor Bolt และ Saddle ที่ระดับแนวท่อ
- เพิ่มท่อระบายคอนเดนเสทจากจุดต่ำของท่อเมนไปยัง Drain Pot และวาล์วแยกระบาย
- เปลี่ยนการคำนวณตำแหน่ง Port ให้ใช้ Matrix World ของชิ้นส่วนจริง แทนการบวกตำแหน่งและคูณสเกลแบบง่าย
- เพิ่ม Runtime Audit ตรวจตำแหน่ง Port ของระบบก๊าซ, Drain, Flare และสายไฟเทียบกับขอบเขต Mesh ของอุปกรณ์เจ้าของจุดต่อ
- ลดงานเงาของชิ้นส่วนขนาดเล็ก ปรับ Shadow Map เป็น 1024 และจำกัด Pixel Ratio สูงสุดที่ 1.6
- เพิ่ม Timeout 12 วินาทีให้ Remote GLB พร้อม Procedural Fallback ที่ตำแหน่งเดียวกับ Asset เป้าหมาย และแสดงสถานะโหลด Asset หลัก
- เพิ่มการคำนวณกำลังไฟฟ้ารวม (Gross) และกำลังไฟฟ้าสุทธิ (Net) โดยให้ปรับโหลดไฟฟ้าช่วยเดินเครื่อง (Auxiliary Power) ได้
- เพิ่ม Browser Smoke Test ด้วย Chromium สำหรับตรวจ Canvas 3D, Runtime Error, Equipment Port Audit, การปรับ Gross/Net และปุ่มพับ/เปิด Process Tour

## Quality checks

Source checks:
```bash
node --input-type=module --check < app.js
node tests/validate-assets.mjs
```

Browser smoke test (requires Node.js, Playwright and Chromium):
```bash
npm install --no-save playwright
npx playwright install chromium
python -m http.server 4173 >/tmp/zaza-http.log 2>&1 &
node tests/browser-smoke.mjs
```

The browser test is also run by GitHub Actions. It checks that the 3D canvas loads, core local assets finish loading, equipment ports remain within their owning equipment bounds, gross/net simulator behavior responds to auxiliary load changes, the process-tour explanation can be folded and reopened, the engine-interlock state machine handles permissives and trips, and the Engineering Workbench P&ID stays linked to simulator readings and selectable 3D assets.


## REV 37 — Fuel energy balance and electrical allocation

- แสดงพลังงานเคมีของก๊าซที่เข้าเครื่องยนต์ (kWth) จากปริมาณก๊าซเครื่องยนต์ × สัดส่วนมีเทน × ค่า LHV สมมติฐาน
- แยกกำลังไฟฟ้ารวม (Gross), กำลังไฟฟ้าที่ใช้ภายใน (Auxiliary) และกำลังไฟฟ้าสุทธิ (Net)
- เพิ่มส่วนต่างพลังงานที่ไม่ได้แสดงเป็นไฟฟ้าตามประสิทธิภาพที่ผู้ใช้กำหนด พร้อมแถบสัดส่วน Fuel → Gross
- เพิ่มแถบแสดงสัดส่วน Gross ที่ถูกใช้ภายในและส่วนที่เหลือจ่ายออก
- เพิ่มกรณีตรวจสอบเมื่อโหลดช่วยเดินเครื่องสูงกว่ากำลังผลิตรวม โดยแสดง Net = 0 และแจ้งกำลังไฟฟ้าที่ขาด
- ขยาย Browser Smoke Test ให้ตรวจสมการพลังงานและกรณี Auxiliary มากกว่ากำลังผลิต
- คำอธิบายกำกับชัดเจนว่าเป็นแบบจำลองเพื่อการเรียนรู้ ไม่ใช่การจำลองความร้อนรายอุปกรณ์หรือข้อมูลรับรองเครื่องจักรจริง


## REV 38 — Instrumentation & Control (I&C)

- เพิ่มเครื่องมือวัด/อุปกรณ์ควบคุมแบบ 3D พร้อม Instrument Tag ที่อ่านได้บนโมเดล: PT-101, FT-101, TT-101, LT-101, TT-201 และ CV-101
- ผูกเครื่องมือวัดกับอุปกรณ์ที่ติดตั้ง ได้แก่ ท่อเมนก๊าซ, Blower, Gas Cooler, ถังรวบรวมคอนเดนเสท, หม้อน้ำเครื่องยนต์ และท่อสาขา Flare
- คลิกอุปกรณ์วัดบนโมเดลหรือเลือกจากรายการเพื่อโฟกัสตำแหน่งและอ่านค่าปัจจุบัน หน่วย ช่วงปกติ จุดติดตั้ง วัตถุประสงค์ และแนวทางตรวจสอบ
- เพิ่มค่าทดลองอุณหภูมิก๊าซหลัง Cooler, ระดับคอนเดนเสท และอุณหภูมิน้ำหล่อเย็นเครื่องยนต์
- เพิ่ม Alarm limits ตัวอย่างแบบ LO/LOLO/HI/HH, Alarm Summary และไฟสัญญาณ Stack Light บนตู้ควบคุมเครื่องยนต์
- เชื่อม CV-101 กับสัดส่วนก๊าซส่งเข้า Flare เพื่อแสดง valve travel feedback 0–100%
- เพิ่ม Browser Smoke Test ตรวจจำนวน Tag, การเลือกอุปกรณ์, สถานะ Alarm, valve feedback และการ Reset กลับสู่สถานะปกติ
- ค่าทั้งหมดเป็นสัญญาณจำลองสำหรับการเรียนรู้ ไม่ได้เชื่อมต่อ PLC/SCADA หรือเครื่องมือวัดภาคสนาม และช่วง Alarm ไม่ใช่ Setpoint สำหรับใช้งานจริง


## REV 39 — Engine start permissives and latched interlock demonstration

- เพิ่มหน้าควบคุมจำลองสถานะ STOPPED / STARTING / RUNNING / TRIPPED
- เพิ่ม Start Permissive 6 เงื่อนไข: แรงดันก๊าซ, อัตราการไหล, อุณหภูมิก๊าซหลัง Cooler, ระดับคอนเดนเสท, อุณหภูมิน้ำหล่อเย็น และสัดส่วนมีเทน
- เพิ่มลำดับเริ่มเดินเครื่อง 4 ขั้น พร้อมแถบความคืบหน้า และยกเลิกลำดับหากเงื่อนไขหลุดระหว่าง STARTING
- เมื่อ RUNNING แล้ว หาก PT/FT/TT/LT เข้าเกณฑ์ Critical จะเข้าสู่ TRIPPED และค้างสถานะจนกว่าจะแก้สาเหตุและสั่ง Reset เอง
- ปุ่ม Reset ถูกยับยั้งขณะยังมีสัญญาณ Critical; Reset สำเร็จแล้วกลับไป STOPPED ไม่เริ่มเครื่องยนต์เอง
- ปรับการหมุนของ Rotor Generator ให้ทำงานเฉพาะเมื่อสถานะจำลองเป็น RUNNING; สัญญาณ Alarm Stack Light เดิมยังแสดงระดับ Alarm แยกจาก Trip Latch
- เพิ่ม Browser Smoke Test สำหรับขอบเขต LO/LOLO/HI/HH, การผ่าน/ไม่ผ่าน Start Permissive, Start Sequence, Trip Latch, Reset Inhibit และ Manual Stop
- ระบุชัดเจนว่าเป็นตรรกะจำลองเพื่อการเรียนรู้ ไม่ใช่ Safety PLC, ไม่ใช่ระบบควบคุมจริง และไม่มีการสั่งปิดวาล์ว/เบี่ยงก๊าซอัตโนมัติ



## REV 40 — Engineering Workbench & interactive P&ID

- เพิ่มหน้า Engineering Workbench เต็มพื้นที่ พร้อมเอกสารฝึกอ่าน P&ID, Equipment Register, Operating Envelope, Process Balance และ Cause & Effect Matrix
- P&ID แสดงเส้นก๊าซดิบ, กิ่ง Flare, เส้นระบายคอนเดนเสท และเส้นกำลังไฟฟ้าแยกชนิดและแสดงหมายเลข Line
- เพิ่ม Equipment Tag ของ Landfill wells/header, Blower, Knockout Drum, Filter, Cooler, Condensate Pot, Flare, Gas Engine, Generator และ Transformer
- แสดง Instrument Bubble PT-101, FT-101, TT-101, LT-101, TT-201 และ CV-101 พร้อมค่าแบบจำลองและ Alarm Severity ที่อัปเดตจาก Simulator
- เลือก Equipment / Instrument บน P&ID หรือ Equipment Register เพื่ออ่านหน้าที่ Process In/Out, operating notes และเปิดตำแหน่งในโมเดล 3D ได้
- เพิ่ม Operating Envelope ตาราง Normal Range, Warning, Critical และ Start Permissive แยกคอลัมน์อย่างชัดเจน
- เพิ่ม Process Balance แสดง total gas, engine/flare split, methane feed, fuel input, gross power, auxiliary load และ net export พร้อมสูตรที่ใช้ในแบบจำลอง
- เพิ่ม Cause & Effect Matrix และคำอธิบายความสัมพันธ์ระหว่าง Alarm, Trip Latch และขอบเขตการควบคุม
- ระบุค่าที่ไม่มีข้อมูลจริง เช่น Pipe DN/Class, Design Pressure/Temperature, vessel sizing, vendor curves, electrical ratings และ relief basis เป็น TBD แทนการสมมติเลข
- P&ID, Tag numbering และ Alarm/Interlock เป็นเอกสารฝึกอ่านเชิงแนวคิด ไม่ใช่ P&ID ที่รับรองตาม ISA-5.1, ไม่ใช่ For Construction และไม่ใช่ Safety PLC
- ขยาย Browser Smoke Test เพื่อตรวจการเปิด Engineering Workbench, การเลือก Instrument/Equipment, live value binding, register, operating envelope, process balance และการเชื่อมเปิดกลับเข้า 3D



## REV 41 — Engineering Line List, preliminary gas sizing and Equipment Datasheets

- เพิ่ม Line List ครบ 9 หมายเลข ครอบคลุมท่อก๊าซดิบ/ก๊าซเข้าเครื่องยนต์/Flare, ท่อระบายคอนเดนเสท และสายไฟฟ้า พร้อม From / To / Service / Phase และสถานะข้อมูลออกแบบ
- เชื่อม Model flow ของแต่ละ Line ID กับ Simulator: Total gas, Engine gas, Flare gas และ Gross electrical estimate
- เพิ่ม Gas-line sizing screening calculator ให้เลือก Line ID และปรับ Gauge pressure, Temperature, Internal diameter และ Target velocity ได้
- แปลง Standard flow เป็น Actual flow ด้วยสมการ Ideal Gas (Z=1) จากฐาน 0 °C และ 101.325 kPa(a) ก่อนคำนวณความเร็วในท่อและ Internal diameter ที่ต้องการตาม Target ที่ผู้ใช้ป้อน
- เพิ่มหมายเหตุสมมติฐานชัดเจน: ไม่คำนวณ Z จริง, pressure drop, gas properties, moisture, corrosion, line class หรือ code compliance จึงใช้เรียนรู้/คัดกรองเบื้องต้นเท่านั้น
- เพิ่ม Equipment Datasheets สำหรับ K-101, V-101, F-101, E-101, FL-101, ENG-201, GEN-201 และ TR-301 โดยแยก Live Model Data, Design Inputs ที่ยังขาด และเอกสาร Vendor ที่ต้องขอ
- เชื่อม Datasheet ไป P&ID และเปิดอุปกรณ์ที่ตรงกันในโมเดล 3D ได้
- เพิ่ม Browser Smoke Test ตรวจจำนวน Line ID, การอัปเดต flow จาก Simulator, ความสัมพันธ์ระหว่าง Diameter กับ Velocity, การเลือก Datasheet และการนำทางกลับ P&ID
- คงค่า DN / Schedule / Material / Design Pressure / Design Temperature / Rated Capacity และ Vendor-certified values เป็น TBD จนกว่าจะมี Design Basis, ข้อมูลจริง และเอกสารผู้ผลิต


## REV 42 — Immersive full-viewport layout and readable responsive UI

- เปลี่ยนโครงหน้าให้ใช้พื้นที่หน้าต่างเบราว์เซอร์เต็มความกว้างและความสูง (100dvh) โดยไม่จำกัดความกว้างสูงสุดแบบเดิม
- ปรับพื้นที่หลักให้โมเดล 3D ใช้พื้นที่ทำงานเกือบทั้งหมด ไม่จองคอลัมน์แผงข้อมูลด้านขวาตลอดเวลา
- เปลี่ยน Inspector เป็นแผงด้านข้างแบบเปิด/ปิดได้จากปุ่มข้อมูล และเปิดอัตโนมัติเมื่อเลือกเครื่องจักรหรือ Instrument
- เพิ่มปุ่ม Fullscreen API ใน Header สำหรับเข้า/ออกโหมดเต็มจอผ่านการกดของผู้ใช้; เมื่อเบราว์เซอร์ไม่รองรับหรือไม่อนุญาต เว็บไซต์ยังคงใช้พื้นที่หน้าต่างเต็มอยู่
- รองรับ safe area บนอุปกรณ์ที่มีรอยบาก, Dynamic Viewport Height, จอมือถือแนวตั้ง/แนวนอน, แท็บเล็ต และจอคอมพิวเตอร์
- จัดชื่อแท็บ Engineering ให้สั้นลง ใช้การเลื่อนแนวนอนแทนการย่อข้อความ และเพิ่มขนาดตัวอักษรในเอกสารและแผงรายละเอียด
- ลดองค์ประกอบแสดงผลที่ซ้ำ/ไม่จำเป็น เช่น Timeline และ FPS ในแถบล่าง โดยคงปุ่มควบคุมกระบวนการไว้
- เพิ่ม Browser Smoke Test สำหรับความกว้างพื้นที่ 3D, สถานะเปิด/ปิด Inspector, Fullscreen control และการไม่ล้นกรอบหน้าจอมือถือ


### REV 42.1 — Mobile viewport overflow correction

- ยึด App Shell กับขอบหน้าจอด้วย Fixed Viewport และ Dynamic Viewport Height เพื่อไม่ให้เอกสารหลักเลื่อนเกินจอบนอุปกรณ์ที่มีแถบ Browser เปลี่ยนขนาด
- ย่อ Header ให้เหมาะกับมือถือจอเล็ก 320 px โดยเก็บปุ่มข้อมูล, เต็มจอ และเดินสำรวจไว้
- เพิ่ม Browser Smoke Test สำหรับจอ 320 × 568, มือถือแนวตั้ง 390 × 844 และแนวนอน 844 × 390


## REV 43 — Contextual drawer interaction and viewport polish

- เพิ่ม Scene Backdrop เมื่อเปิดแผงข้อมูล เพื่อให้แตะ/คลิกพื้นที่นอกแผงเพื่อปิดได้ และลดการกดผิดฉากระหว่างอ่านข้อมูล
- ปรับสถานะ inert / aria-hidden ของแผงตามการเปิด/ปิด ไม่ให้โฟกัสคีย์บอร์ดหลุดเข้าองค์ประกอบที่ซ่อนอยู่
- เมื่อเปิดแผงจากปุ่ม Header จะย้าย Focus ไปที่ปุ่มปิด และคืน Focus กลับปุ่มต้นทางเมื่อปิดด้วย Backdrop, ปุ่ม X หรือ Escape
- เพิ่มการปรับขนาด Renderer ด้วย ResizeObserver, Window Resize, Orientation Change และ Visual Viewport เพื่อรองรับ Fullscreen / หมุนมือถือ / Browser UI เปลี่ยนความสูง
- ปิด Engineering Workbench โดยอัตโนมัติเมื่อเปิด เพื่อไม่ให้ Drawer ซ้อนกับ Document Workspace
- เพิ่ม Browser Smoke Test ตรวจ Backdrop, Focus Return และ Canvas resize หลังเปลี่ยนขนาดหน้าต่าง




## REV 47 — Actual generation state, guided-tour transport and touch explorer

- แยก Potential Gross / Potential Net ออกจาก Actual Gross / Actual Net โดย Actual จะเป็นศูนย์เมื่อเครื่องยนต์ไม่อยู่ในสถานะ RUNNING และอัปเดตตาม STOPPED / STARTING / RUNNING / TRIPPED
- ใน Training Model กำหนดให้ก๊าซที่รวบรวมได้แสดงเส้นทางไป Flare เมื่อเครื่องยนต์หยุด และเปลี่ยนกลับเป็นสัดส่วน Flare/Engine ที่ตั้งไว้เมื่อเครื่องยนต์ RUNNING; นี่เป็นสมมติฐานสาธิต ไม่ใช่การควบคุมวาล์วจริง
- เพิ่ม Actual gas split, Actual generation และ Actual net export ใน Engineering Process Balance พร้อมข้อความแยก Potential กับ Actual
- เพิ่ม Runtime Engineering Reference Audit ตรวจ Equipment tag → 3D component, Line ID → Line List และ P&ID รวมถึงการแมป flow key
- เพิ่ม Process Tour Previous / Next / Pause / Resume / Exit, ปรับความเร็ว 0.75×–2.0× และปุ่มลัด Arrow Left / Arrow Right / Space / Esc
- เพิ่มจอยเดินบนจอสัมผัส, พื้นที่ปัดหมุนกล้อง และปุ่มกระโดด/วิ่ง/สำรวจ โดยไม่บังคับใช้ Pointer Lock บนอุปกรณ์ Touch
- เพิ่ม Browser Smoke Test สำหรับ Actual output, Engineering Reference Audit, Process Tour transport และ Touch controls

ข้อจำกัด: ค่า Potential/Actual, การแบ่งก๊าซไป Flare เมื่อเครื่องยนต์หยุด, Alarm และ Interlock เป็น logic สำหรับการเรียนรู้เท่านั้น ไม่ใช่ PLC/SCADA, Safety PLC, Process Simulator ที่ผ่านการสอบเทียบ หรือคำสั่งควบคุมอุปกรณ์จริง.


## REV 48 — Walk HUD และ Inspector ทำงานร่วมกัน
- แก้ชั้นฉากหลังของแผงข้อมูลไม่ให้บังปุ่มควบคุมโหมดเดินสำรวจ เมื่อผู้ใช้เปิดแผงข้อมูลค้างไว้แล้วเริ่มเดิน
- ยังคงเปิดแผงข้อมูลและปรับค่าจำลองได้ระหว่างเดิน โดยปิดการรับคลิกของ scrim เฉพาะช่วงที่อยู่ในโหมดเดิน และคืนพฤติกรรมปิดแผงตามปกติเมื่อออกจากโหมดเดิน
- เพิ่ม Browser Smoke coverage สำหรับกรณีเปิด Inspector ค้างไว้ → เข้า Walk Mode → ใช้ปุ่มควบคุมสัมผัส → ออกจาก Walk Mode → ตรวจคืนสภาพ scrim


## REV 49 — ปุ่มออกจากโหมดเดินเข้าถึงได้ตลอด
- ย้ายปุ่ม “ออกจากโหมดเดิน” ไปไว้บนแถบด้านบนของหน้าเว็บ เพื่อไม่ให้แผง Inspector ที่เปิดทับฉากบนมือถือบังปุ่มออก
- ซ่อนปุ่มเริ่มเดินระหว่างอยู่ในโหมดเดิน และแสดงปุ่มออกแทน พร้อมคืนสถานะเดิมเมื่อออก
- เพิ่ม Browser Smoke ตรวจการแสดง/ซ่อนปุ่มในสถานการณ์ที่ Inspector เปิดค้างอยู่
