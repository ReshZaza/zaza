# Landfill Gas to Energy — Interactive 3D Engineering Model

เว็บไซต์สาธิตกระบวนการผลิตพลังงานจากก๊าซหลุมฝังกลบขยะ (Landfill Gas to Energy) สำหรับการนำเสนอและการเรียนรู้เชิงวิศวกรรม

## สิ่งที่ทำได้

### โมเดลและสภาพแวดล้อม 3 มิติ
- หมุนมุมมอง ซูม และเปลี่ยนเป็นมุมมองด้านบน/ด้านข้าง
- ฉากรอบโรงงานประกอบด้วยพื้นที่สีเขียว ต้นไม้ บ่อน้ำ อาคาร ถนน ไฟถนน และรถยนต์ที่วิ่งเป็นวงรอบ
- คลิกชุดอุปกรณ์เพื่อเปิดข้อมูลภาษาไทยและค่าจำลอง
- รายการอุปกรณ์และคู่มือขั้นตอนทำให้เลือกอ่านได้โดยไม่ต้องหาในโมเดลอย่างเดียว

### Exploded View และการตรวจชิ้นส่วน
- เลือกอุปกรณ์ก่อน แล้วกด “แยกชิ้นส่วนเพื่อสำรวจ”
- ชิ้นส่วนย่อยจะแยกออกจากชุดหลักเป็นกลุ่มที่เลือกได้
- คลิกชิ้นส่วนในฉากหรือในรายการเพื่ออ่านคำอธิบาย
- ใช้ปุ่ม X/Y/Z เพื่อหมุนชิ้นส่วนที่เลือกทีละ 15 องศา
- ใช้เมาส์ลาก/เลื่อนเพื่อหมุนมุมกล้องและซูมดูชิ้นส่วน

### ทดลองปรับค่าจำลอง
ปรับค่าต่อไปนี้ได้จากแถบ “ทดลองค่า”:
- อัตราการไหลก๊าซ (Nm³/h)
- สัดส่วนมีเทน (% CH₄)
- ความดันก๊าซ (kPa)
- ประสิทธิภาพเครื่องยนต์ (%)
- สัดส่วนก๊าซที่ส่งไป Flare (%)

คำนวณกำลังไฟฟ้าโดยประมาณด้วยสมการ:
`Power (kW) = Gas to Engine (Nm³/h) × CH₄ fraction × 9.94 (kWh/Nm³) × Electrical efficiency`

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
