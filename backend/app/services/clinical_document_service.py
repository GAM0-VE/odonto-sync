from datetime import date, datetime
from pathlib import Path
from urllib.parse import quote
from zoneinfo import ZoneInfo

from fpdf import FPDF

from app.core.config import settings
from app.models.clinical_record import ClinicalRecord
from app.models.patient import Patient
from app.models.user import User

# Rutas estándar de la fuente Unicode DejaVu en Debian/Ubuntu (fonts-dejavu-core)
DEJAVU_REGULAR = Path("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf")
DEJAVU_BOLD = Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf")

# Paleta clínica neutra / azul petróleo (RGB)
TEAL_PRIMARY = (15, 118, 110)
SLATE_DARK = (15, 23, 42)
SLATE_MUTED = (71, 85, 105)
SURFACE_LIGHT = (244, 248, 248)
BORDER_LIGHT = (203, 213, 225)


def _normalize_latin1(text: str) -> str:
    """Normaliza texto a Latin-1 seguro cuando no está disponible la fuente Unicode."""
    normalized = text.replace("•", "-").replace("—", "-").replace("–", "-")
    return normalized.encode("latin-1", errors="replace").decode("latin-1")


class _ClinicalIndicationsPDF(FPDF):
    """Plantilla FPDF personalizada con pie de página clínico y línea de firma."""

    def __init__(self, doctor_label: str, font_family: str, use_unicode: bool):
        super().__init__(orientation="P", unit="mm", format="A4")
        self.doctor_label = doctor_label
        self.font_family = font_family
        self.use_unicode = use_unicode

    def prepare_text(self, value: str) -> str:
        if self.use_unicode:
            return value
        return _normalize_latin1(value)

    def footer(self):
        # Reserva espacio inferior para firma del odontólogo y marca discreta
        self.set_y(-28)
        page_center = self.w / 2

        self.set_draw_color(*BORDER_LIGHT)
        self.set_line_width(0.35)
        self.line(page_center - 38, self.get_y(), page_center + 38, self.get_y())

        self.ln(2)
        self.set_font(self.font_family, "B", 9)
        self.set_text_color(*SLATE_DARK)
        self.cell(0, 5, self.prepare_text(self.doctor_label), align="C")
        self.ln(4.5)

        self.set_font(self.font_family, "", 8)
        self.set_text_color(*SLATE_MUTED)
        self.cell(0, 4, self.prepare_text("Firma y sello profesional"), align="C")
        self.ln(5.5)

        self.set_font(self.font_family, "", 7.5)
        self.cell(0, 4, self.prepare_text("Generado con OdontoSync"), align="R")


def _calculate_age(birth_date: date | None) -> int | None:
    """Calcula la edad exacta en años usando la fecha actual de la zona horaria clínica."""
    if birth_date is None:
        return None
    today = datetime.now(ZoneInfo(settings.CLINIC_TIMEZONE)).date()
    age = today.year - birth_date.year - (
        (today.month, today.day) < (birth_date.month, birth_date.day)
    )
    return age if age >= 0 else None


def _draw_section_heading(pdf: _ClinicalIndicationsPDF, title: str) -> None:
    """Dibuja un encabezado de bloque clínico con barra lateral azul petróleo."""
    y_start = pdf.get_y()
    pdf.set_fill_color(*TEAL_PRIMARY)
    pdf.rect(pdf.l_margin, y_start, 2.2, 6.5, style="F")

    pdf.set_x(pdf.l_margin + 5)
    pdf.set_font(pdf.font_family, "B", 11)
    pdf.set_text_color(*TEAL_PRIMARY)
    pdf.cell(0, 6.5, pdf.prepare_text(title))
    pdf.ln(8.5)


def generate_indications_pdf(
    record: ClinicalRecord,
    patient: Patient,
    doctor: User,
) -> bytes:
    """Genera el documento PDF de diagnóstico e indicaciones (nunca incluye technical_notes)."""
    use_unicode = DEJAVU_REGULAR.is_file() and DEJAVU_BOLD.is_file()
    font_family = "DejaVu" if use_unicode else "Helvetica"
    doctor_label = f"Dr(a). {doctor.full_name}"
    clinic_name = doctor.clinic_name or "Consultorio Odontológico"

    pdf = _ClinicalIndicationsPDF(
        doctor_label=doctor_label,
        font_family=font_family,
        use_unicode=use_unicode,
    )
    if use_unicode:
        pdf.add_font("DejaVu", "", str(DEJAVU_REGULAR))
        pdf.add_font("DejaVu", "B", str(DEJAVU_BOLD))

    pdf.set_margins(left=18, top=16, right=18)
    pdf.set_auto_page_break(auto=True, margin=32)
    pdf.add_page()

    # --- Encabezado del consultorio y odontólogo ---
    pdf.set_font(font_family, "B", 16)
    pdf.set_text_color(*TEAL_PRIMARY)
    pdf.cell(0, 8, pdf.prepare_text(clinic_name))
    pdf.ln(7.5)

    pdf.set_font(font_family, "B", 10.5)
    pdf.set_text_color(*SLATE_DARK)
    doctor_subtitle = doctor_label
    if doctor.specialty:
        doctor_subtitle = f"{doctor_label}  |  {doctor.specialty}"
    pdf.cell(0, 5.5, pdf.prepare_text(doctor_subtitle))
    pdf.ln(6)

    pdf.set_font(font_family, "", 9.5)
    pdf.set_text_color(*SLATE_MUTED)
    pdf.cell(0, 5, pdf.prepare_text("Hoja de Diagnóstico e Indicaciones para el Paciente"))
    pdf.ln(7)

    pdf.set_draw_color(*TEAL_PRIMARY)
    pdf.set_line_width(0.6)
    pdf.line(pdf.l_margin, pdf.get_y(), pdf.w - pdf.r_margin, pdf.get_y())
    pdf.ln(7)

    # --- Datos de la consulta en recuadro sutil ---
    visit_date_str = record.visit_date.strftime("%d/%m/%Y")
    patient_full_name = f"{patient.first_name} {patient.last_name}"

    detail_rows = [
        ("Paciente:", patient_full_name),
        ("Cédula / Documento:", patient.document_id),
    ]
    if patient.birth_date:
        birth_str = patient.birth_date.strftime("%d/%m/%Y")
        age = _calculate_age(patient.birth_date)
        birth_label = f"{birth_str} ({age} años)" if age is not None else birth_str
        detail_rows.append(("Fecha de nacimiento:", birth_label))

    detail_rows.extend([
        ("Fecha de consulta:", visit_date_str),
        ("Procedimiento realizado:", record.procedure_performed),
    ])
    if record.tooth_number:
        detail_rows.append(("Pieza dental (FDI):", record.tooth_number))

    box_y = pdf.get_y()
    box_height = 6 + (len(detail_rows) * 6.5)
    usable_width = pdf.w - pdf.l_margin - pdf.r_margin

    pdf.set_fill_color(*SURFACE_LIGHT)
    pdf.set_draw_color(*BORDER_LIGHT)
    pdf.set_line_width(0.3)
    pdf.rect(pdf.l_margin, box_y, usable_width, box_height, style="DF")

    pdf.set_y(box_y + 3)
    for label, value in detail_rows:
        pdf.set_x(pdf.l_margin + 4)
        pdf.set_font(font_family, "B", 9.5)
        pdf.set_text_color(*SLATE_MUTED)
        pdf.cell(48, 6.5, pdf.prepare_text(label))

        pdf.set_font(font_family, "", 9.5)
        pdf.set_text_color(*SLATE_DARK)
        pdf.cell(0, 6.5, pdf.prepare_text(value))
        pdf.ln(6.5)

    pdf.set_y(box_y + box_height + 9)

    # --- Bloque: Diagnóstico / Qué presenta ---
    _draw_section_heading(pdf, "Diagnóstico / Qué presenta")
    diagnosis_text = (
        record.patient_diagnosis.strip()
        if record.patient_diagnosis and record.patient_diagnosis.strip()
        else "No especificado."
    )
    pdf.set_x(pdf.l_margin)
    pdf.set_font(font_family, "", 10)
    pdf.set_text_color(
        *(SLATE_DARK if record.patient_diagnosis and record.patient_diagnosis.strip() else SLATE_MUTED)
    )
    pdf.multi_cell(0, 6, pdf.prepare_text(diagnosis_text))
    pdf.ln(7)

    # --- Bloque: Indicaciones y Cuidados ---
    _draw_section_heading(pdf, "Indicaciones y Cuidados")
    instructions_text = (
        record.care_instructions.strip()
        if record.care_instructions and record.care_instructions.strip()
        else "Sin indicaciones adicionales registradas."
    )
    pdf.set_x(pdf.l_margin)
    pdf.set_font(font_family, "", 10)
    pdf.set_text_color(
        *(SLATE_DARK if record.care_instructions and record.care_instructions.strip() else SLATE_MUTED)
    )
    pdf.multi_cell(0, 6, pdf.prepare_text(instructions_text))

    return bytes(pdf.output())


def build_whatsapp_indications_link(
    record: ClinicalRecord,
    patient: Patient,
    doctor: User,
) -> dict[str, str]:
    """Construye el mensaje amable para el paciente y su enlace wa.me (sin notas técnicas)."""
    clinic_name = doctor.clinic_name or "Consultorio Odontológico"
    doctor_label = f"Dr(a). {doctor.full_name}"
    visit_date_str = record.visit_date.strftime("%d/%m/%Y")

    lines = [
        f"Hola {patient.first_name}, te saluda {doctor_label} de {clinic_name}.",
        f"Te compartimos el resumen de tu atención odontológica del {visit_date_str}:",
        "",
        f"*Procedimiento:* {record.procedure_performed}",
    ]

    if record.tooth_number:
        lines.append(f"*Pieza dental:* {record.tooth_number}")

    if record.patient_diagnosis and record.patient_diagnosis.strip():
        lines.extend(["", f"*Qué presenta:* {record.patient_diagnosis.strip()}"])

    if record.care_instructions and record.care_instructions.strip():
        lines.extend(["", "*Indicaciones y cuidados:*", record.care_instructions.strip()])

    lines.extend([
        "",
        "Ante cualquier duda o molestia, puedes responder por este medio.",
    ])

    message = "\n".join(lines)
    phone_digits = "".join(ch for ch in (patient.phone or "") if ch.isdigit())
    encoded_message = quote(message)
    whatsapp_url = f"https://wa.me/{phone_digits}?text={encoded_message}"

    return {
        "phone": phone_digits,
        "message": message,
        "whatsapp_url": whatsapp_url,
    }
