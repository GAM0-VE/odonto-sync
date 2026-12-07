from datetime import date, datetime, timezone
from pathlib import Path
from urllib.parse import quote
from zoneinfo import ZoneInfo

from fpdf import FPDF
from PIL import Image, UnidentifiedImageError

from app.core.config import settings
from app.core.storage import resolve_safe_logo_path
from app.models.clinical_document import ClinicalDocument
from app.models.clinical_record import ClinicalRecord
from app.models.odontogram import OdontogramTooth
from app.models.patient import Anamnesis, Patient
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
DANGER_BG = (254, 242, 242)
DANGER_BORDER = (254, 202, 202)
DANGER_TEXT = (185, 28, 28)


def _normalize_latin1(text: str) -> str:
    """Normaliza texto a Latin-1 seguro cuando no está disponible la fuente Unicode."""
    normalized = text.replace("•", "-").replace("—", "-").replace("–", "-").replace("·", "-")
    return normalized.encode("latin-1", errors="replace").decode("latin-1")


def _format_doctor_label(doctor: User) -> str:
    """Devuelve el nombre del profesional anteponiendo Dr(a). si no incluye título."""
    name = (doctor.full_name or "").strip()
    lowered = name.lower()
    if lowered.startswith(("dr.", "dra.", "dr ", "dra ")):
        return name
    return f"Dr(a). {name}"


def _format_license_line(doctor: User) -> str | None:
    """Construye la línea de credencial profesional sin atarla a un país fijo."""
    number = (doctor.license_number or "").strip()
    if not number:
        return None
    label = (doctor.license_label or "").strip() or "Registro Profesional"
    return f"{label}: {number}"


def _calculate_age(birth_date: date | None) -> int | None:
    """Calcula la edad exacta en años usando la fecha actual de la zona horaria clínica."""
    if birth_date is None:
        return None
    today = datetime.now(ZoneInfo(settings.CLINIC_TIMEZONE)).date()
    age = today.year - birth_date.year - (
        (today.month, today.day) < (birth_date.month, birth_date.day)
    )
    return age if age >= 0 else None


def _format_clinic_datetime(dt: datetime | None, with_time: bool = False) -> str:
    """Formatea un datetime naive UTC (o aware) a fecha local clínica DD/MM/AAAA."""
    if dt is None:
        return datetime.now(ZoneInfo(settings.CLINIC_TIMEZONE)).strftime("%d/%m/%Y")
    clinic_tz = ZoneInfo(settings.CLINIC_TIMEZONE)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    local_dt = dt.astimezone(clinic_tz)
    return local_dt.strftime("%d/%m/%Y %H:%M" if with_time else "%d/%m/%Y")


class ClinicBasePDF(FPDF):
    """Clase base reutilizable para todos los documentos PDF clínicos de OdontoSync."""

    def __init__(self, doctor: User, document_title: str = ""):
        super().__init__(orientation="P", unit="mm", format="A4")
        self.doctor = doctor
        self.document_title = document_title
        self.use_unicode = DEJAVU_REGULAR.is_file() and DEJAVU_BOLD.is_file()
        self.font_family = "DejaVu" if self.use_unicode else "Helvetica"

        # Registra las fuentes antes de add_page() para que header() y footer() puedan usarlas
        if self.use_unicode:
            self.add_font("DejaVu", "", str(DEJAVU_REGULAR))
            self.add_font("DejaVu", "B", str(DEJAVU_BOLD))

        self.alias_nb_pages()
        self.set_margins(left=18, top=14, right=18)
        self.set_auto_page_break(auto=True, margin=24)

    def prepare_text(self, value: str) -> str:
        """Garantiza codificación segura según la fuente activa (Unicode o Latin-1)."""
        text = value if isinstance(value, str) else str(value)
        if self.use_unicode:
            return text
        return _normalize_latin1(text)

    def header(self):
        """Dibuja automáticamente el membrete del consultorio con logo opcional y datos del doctor."""
        top_y = self.t_margin
        usable_width = self.w - self.l_margin - self.r_margin
        logo_path = resolve_safe_logo_path(self.doctor.clinic_logo_path)

        logo_h = 0.0
        text_x = self.l_margin
        text_w = usable_width

        if logo_path is not None:
            try:
                with Image.open(logo_path) as img:
                    w_px, h_px = img.size
                if w_px > 0 and h_px > 0:
                    max_w_mm = 34.0
                    max_h_mm = 17.0
                    scale = min(max_w_mm / w_px, max_h_mm / h_px)
                    logo_w = w_px * scale
                    logo_h = h_px * scale
                    self.image(str(logo_path), x=self.l_margin, y=top_y, w=logo_w, h=logo_h)
                    text_x = self.l_margin + logo_w + 5.0
                    text_w = max(60.0, usable_width - logo_w - 5.0)
            except (UnidentifiedImageError, OSError, ValueError, RuntimeError):
                # Degrada limpiamente sin logo si el archivo está corrupto o ilegible
                logo_h = 0.0
                text_x = self.l_margin
                text_w = usable_width

        clinic_name = (self.doctor.clinic_name or "").strip() or "Consultorio Odontológico"
        self.set_xy(text_x, top_y)
        self.set_font(self.font_family, "B", 14.5)
        self.set_text_color(*TEAL_PRIMARY)
        self.multi_cell(text_w, 6.2, self.prepare_text(clinic_name))

        doctor_subtitle = _format_doctor_label(self.doctor)
        if self.doctor.specialty and self.doctor.specialty.strip():
            doctor_subtitle = f"{doctor_subtitle}  |  {self.doctor.specialty.strip()}"
        self.set_x(text_x)
        self.set_font(self.font_family, "B", 9.5)
        self.set_text_color(*SLATE_DARK)
        self.multi_cell(text_w, 4.8, self.prepare_text(doctor_subtitle))

        license_line = _format_license_line(self.doctor)
        if license_line:
            self.set_x(text_x)
            self.set_font(self.font_family, "", 8.5)
            self.set_text_color(*SLATE_MUTED)
            self.multi_cell(text_w, 4.3, self.prepare_text(license_line))

        contact_parts = [
            part.strip()
            for part in (
                self.doctor.clinic_phone,
                self.doctor.clinic_email,
                self.doctor.clinic_address,
            )
            if part and part.strip()
        ]
        if contact_parts:
            self.set_x(text_x)
            self.set_font(self.font_family, "", 8)
            self.set_text_color(*SLATE_MUTED)
            self.multi_cell(text_w, 4.0, self.prepare_text("  ·  ".join(contact_parts)))

        divider_y = max(top_y + logo_h, self.get_y()) + 3.0
        self.set_draw_color(*TEAL_PRIMARY)
        self.set_line_width(0.55)
        self.line(self.l_margin, divider_y, self.w - self.r_margin, divider_y)

        if self.document_title:
            self.set_xy(self.l_margin, divider_y + 2.5)
            self.set_font(self.font_family, "B", 10.5)
            self.set_text_color(*SLATE_MUTED)
            self.cell(0, 5.5, self.prepare_text(self.document_title))
            self.set_y(divider_y + 10.5)
        else:
            self.set_y(divider_y + 5.5)

        self.set_x(self.l_margin)

    def footer(self):
        """Dibuja pie de página discreto con contacto del consultorio y paginación."""
        self.set_y(-16)
        usable_width = self.w - self.l_margin - self.r_margin

        self.set_draw_color(*BORDER_LIGHT)
        self.set_line_width(0.3)
        self.line(self.l_margin, self.get_y(), self.w - self.r_margin, self.get_y())
        self.ln(2)

        left_parts = [
            part.strip()
            for part in (self.doctor.clinic_phone, self.doctor.clinic_address)
            if part and part.strip()
        ]
        left_text = " · ".join(left_parts) if left_parts else "Generado con OdontoSync"
        if len(left_text) > 78:
            left_text = f"{left_text[:75].rstrip()}..."

        self.set_font(self.font_family, "", 7.5)
        self.set_text_color(*SLATE_MUTED)
        self.cell(usable_width * 0.72, 4.5, self.prepare_text(left_text), align="L")
        self.cell(0, 4.5, self.prepare_text(f"Página {self.page_no()}/{{nb}}"), align="R")


def _estimate_lines(pdf: ClinicBasePDF, text: str, max_width: float) -> int:
    """Estima cuántas líneas ocupará un texto envuelto dentro de max_width."""
    prepared = pdf.prepare_text(text)
    total = 0
    for paragraph in prepared.splitlines() or [""]:
        words = paragraph.split(" ")
        current = ""
        lines_count = 1
        for word in words:
            candidate = f"{current} {word}".strip() if current else word
            if pdf.get_string_width(candidate) <= max_width:
                current = candidate
            else:
                if current:
                    lines_count += 1
                current = word
        total += lines_count
    return max(1, total)


def _draw_section_heading(pdf: ClinicBasePDF, title: str) -> None:
    """Dibuja un encabezado de bloque clínico con barra lateral azul petróleo."""
    if pdf.get_y() + 18 > pdf.page_break_trigger:
        pdf.add_page()

    y_start = pdf.get_y()
    pdf.set_fill_color(*TEAL_PRIMARY)
    pdf.rect(pdf.l_margin, y_start, 2.2, 6.2, style="F")

    pdf.set_x(pdf.l_margin + 5)
    pdf.set_font(pdf.font_family, "B", 11)
    pdf.set_text_color(*TEAL_PRIMARY)
    pdf.cell(0, 6.2, pdf.prepare_text(title))
    pdf.ln(8.0)


def _draw_detail_box(pdf: ClinicBasePDF, rows: list[tuple[str, str]]) -> None:
    """Dibuja una tarjeta compacta de pares etiqueta-valor con ajuste automático multilínea."""
    if not rows:
        return

    usable_width = pdf.w - pdf.l_margin - pdf.r_margin
    label_w = 46.0
    value_w = usable_width - label_w - 8.0
    line_h = 5.5

    pdf.set_font(pdf.font_family, "", 9.5)
    row_heights: list[float] = []
    for _, value in rows:
        lines = _estimate_lines(pdf, value or "-", value_w)
        row_heights.append(max(6.0, lines * line_h + 0.6))

    box_height = 6.0 + sum(row_heights)
    if pdf.get_y() + box_height > pdf.page_break_trigger:
        pdf.add_page()

    box_y = pdf.get_y()
    pdf.set_fill_color(*SURFACE_LIGHT)
    pdf.set_draw_color(*BORDER_LIGHT)
    pdf.set_line_width(0.3)
    pdf.rect(pdf.l_margin, box_y, usable_width, box_height, style="DF")

    cursor_y = box_y + 3.0
    for (label, value), row_h in zip(rows, row_heights):
        pdf.set_xy(pdf.l_margin + 4.0, cursor_y)
        pdf.set_font(pdf.font_family, "B", 9.5)
        pdf.set_text_color(*SLATE_MUTED)
        pdf.cell(label_w, line_h, pdf.prepare_text(label))

        pdf.set_xy(pdf.l_margin + 4.0 + label_w, cursor_y)
        pdf.set_font(pdf.font_family, "", 9.5)
        pdf.set_text_color(*SLATE_DARK)
        pdf.multi_cell(value_w, line_h, pdf.prepare_text(value or "-"))
        cursor_y += row_h

    pdf.set_y(box_y + box_height + 7.5)
    pdf.set_x(pdf.l_margin)


def _draw_single_signature_block(pdf: ClinicBasePDF, doctor: User) -> None:
    """Dibuja el bloque de firma del odontólogo evitando cortes entre páginas."""
    if pdf.get_y() + 34 > pdf.page_break_trigger:
        pdf.add_page()
    else:
        pdf.ln(10)

    page_center = pdf.w / 2
    line_y = pdf.get_y() + 8
    pdf.set_draw_color(*BORDER_LIGHT)
    pdf.set_line_width(0.35)
    pdf.line(page_center - 40, line_y, page_center + 40, line_y)

    pdf.set_y(line_y + 2)
    pdf.set_font(pdf.font_family, "B", 9.5)
    pdf.set_text_color(*SLATE_DARK)
    pdf.cell(0, 5, pdf.prepare_text(_format_doctor_label(doctor)), align="C")
    pdf.ln(4.8)

    license_line = _format_license_line(doctor)
    if license_line:
        pdf.set_font(pdf.font_family, "", 8.5)
        pdf.set_text_color(*SLATE_MUTED)
        pdf.cell(0, 4.3, pdf.prepare_text(license_line), align="C")
        pdf.ln(4.3)

    pdf.set_font(pdf.font_family, "", 8)
    pdf.set_text_color(*SLATE_MUTED)
    pdf.cell(0, 4.2, pdf.prepare_text("Firma y sello profesional"), align="C")


def _draw_consent_signature_block(
    pdf: ClinicBasePDF,
    patient: Patient,
    doctor: User,
) -> None:
    """Dibuja doble bloque de firma (Paciente / Representante y Odontólogo) + fecha."""
    if pdf.get_y() + 44 > pdf.page_break_trigger:
        pdf.add_page()
    else:
        pdf.ln(12)

    usable_width = pdf.w - pdf.l_margin - pdf.r_margin
    col_gap = 14.0
    col_w = (usable_width - col_gap) / 2
    left_x = pdf.l_margin
    right_x = pdf.l_margin + col_w + col_gap
    line_y = pdf.get_y() + 10

    pdf.set_draw_color(*SLATE_MUTED)
    pdf.set_line_width(0.35)
    pdf.line(left_x + 4, line_y, left_x + col_w - 4, line_y)
    pdf.line(right_x + 4, line_y, right_x + col_w - 4, line_y)

    # Columna izquierda: Paciente / Representante
    pdf.set_xy(left_x, line_y + 2)
    pdf.set_font(pdf.font_family, "B", 9)
    pdf.set_text_color(*SLATE_DARK)
    pdf.cell(col_w, 4.8, pdf.prepare_text("Paciente / Representante"), align="C")

    pdf.set_xy(left_x, line_y + 7)
    pdf.set_font(pdf.font_family, "", 8.5)
    pdf.set_text_color(*SLATE_MUTED)
    pdf.cell(
        col_w,
        4.3,
        pdf.prepare_text(f"{patient.first_name} {patient.last_name}"),
        align="C",
    )

    pdf.set_xy(left_x, line_y + 11.5)
    pdf.cell(
        col_w,
        4.3,
        pdf.prepare_text(f"Doc.: {patient.document_id}"),
        align="C",
    )

    # Columna derecha: Odontólogo
    pdf.set_xy(right_x, line_y + 2)
    pdf.set_font(pdf.font_family, "B", 9)
    pdf.set_text_color(*SLATE_DARK)
    pdf.cell(col_w, 4.8, pdf.prepare_text("Odontólogo Tratante"), align="C")

    pdf.set_xy(right_x, line_y + 7)
    pdf.set_font(pdf.font_family, "", 8.5)
    pdf.set_text_color(*SLATE_MUTED)
    pdf.cell(col_w, 4.3, pdf.prepare_text(_format_doctor_label(doctor)), align="C")

    license_line = _format_license_line(doctor)
    if license_line:
        pdf.set_xy(right_x, line_y + 11.5)
        pdf.cell(col_w, 4.3, pdf.prepare_text(license_line), align="C")

    pdf.set_xy(pdf.l_margin, line_y + 20)
    pdf.set_font(pdf.font_family, "", 8.5)
    pdf.set_text_color(*SLATE_MUTED)
    pdf.cell(0, 5, pdf.prepare_text("Fecha de aceptación: ____ / ____ / ________"), align="L")


def _build_patient_identity_rows(patient: Patient) -> list[tuple[str, str]]:
    """Construye filas estándar con datos demográficos y edad calculada del paciente."""
    rows: list[tuple[str, str]] = [
        ("Paciente:", f"{patient.first_name} {patient.last_name}"),
        ("Cédula / Documento:", patient.document_id),
    ]
    if patient.birth_date:
        birth_str = patient.birth_date.strftime("%d/%m/%Y")
        age = _calculate_age(patient.birth_date)
        birth_label = f"{birth_str} ({age} años)" if age is not None else birth_str
        rows.append(("Fecha de nacimiento:", birth_label))
    return rows


def generate_indications_pdf(
    record: ClinicalRecord,
    patient: Patient,
    doctor: User,
) -> bytes:
    """Genera el documento PDF de diagnóstico e indicaciones (nunca incluye technical_notes)."""
    pdf = ClinicBasePDF(
        doctor=doctor,
        document_title="Hoja de Diagnóstico e Indicaciones para el Paciente",
    )
    pdf.add_page()

    detail_rows = _build_patient_identity_rows(patient)
    detail_rows.extend([
        ("Fecha de consulta:", record.visit_date.strftime("%d/%m/%Y")),
        ("Procedimiento realizado:", record.procedure_performed),
    ])
    if record.tooth_number:
        detail_rows.append(("Pieza dental (FDI):", record.tooth_number))
    _draw_detail_box(pdf, detail_rows)

    _draw_section_heading(pdf, "Diagnóstico / Qué presenta")
    diagnosis_text = (
        record.patient_diagnosis.strip()
        if record.patient_diagnosis and record.patient_diagnosis.strip()
        else "No especificado."
    )
    pdf.set_x(pdf.l_margin)
    pdf.set_font(pdf.font_family, "", 10)
    pdf.set_text_color(
        *(SLATE_DARK if record.patient_diagnosis and record.patient_diagnosis.strip() else SLATE_MUTED)
    )
    pdf.multi_cell(0, 6, pdf.prepare_text(diagnosis_text))
    pdf.ln(6)

    _draw_section_heading(pdf, "Indicaciones y Cuidados")
    instructions_text = (
        record.care_instructions.strip()
        if record.care_instructions and record.care_instructions.strip()
        else "Sin indicaciones adicionales registradas."
    )
    pdf.set_x(pdf.l_margin)
    pdf.set_font(pdf.font_family, "", 10)
    pdf.set_text_color(
        *(SLATE_DARK if record.care_instructions and record.care_instructions.strip() else SLATE_MUTED)
    )
    pdf.multi_cell(0, 6, pdf.prepare_text(instructions_text))

    _draw_single_signature_block(pdf, doctor)
    return bytes(pdf.output())


_SURFACE_LABELS_ES: tuple[tuple[str, str], ...] = (
    ("occlusal", "Oclusal"),
    ("mesial", "Mesial"),
    ("distal", "Distal"),
    ("vestibular", "Vestibular"),
    ("lingual", "Lingual"),
)


def _format_odontogram_findings(tooth: OdontogramTooth) -> str:
    """Formatea los hallazgos y tratamientos de una pieza dental FDI en español clínico."""
    if tooth.tooth_status == "missing":
        return "Ausente"

    parts: list[str] = []
    if tooth.tooth_status == "extraction":
        parts.append("Extracción indicada")
    if tooth.has_endodontics:
        parts.append("Endodoncia")
    if tooth.has_crown:
        parts.append("Corona")

    surfaces = tooth.surfaces if isinstance(tooth.surfaces, dict) else {}
    caries_surfaces = [
        label for key, label in _SURFACE_LABELS_ES if surfaces.get(key) == "caries"
    ]
    restoration_surfaces = [
        label for key, label in _SURFACE_LABELS_ES if surfaces.get(key) == "restoration"
    ]

    if caries_surfaces:
        parts.append(f"Caries ({', '.join(caries_surfaces)})")
    if restoration_surfaces:
        parts.append(f"Restauración ({', '.join(restoration_surfaces)})")

    if not parts:
        return "Sano (con observación)"
    return " · ".join(parts)


def _draw_odontogram_table(
    pdf: ClinicBasePDF,
    odontogram_teeth: list[OdontogramTooth],
) -> None:
    """Dibuja la tabla ordenada del odontograma FDI en la Historia Clínica PDF."""
    usable_w = pdf.w - pdf.l_margin - pdf.r_margin
    col_tooth_w = 18.0
    col_findings_w = 96.0
    col_notes_w = usable_w - col_tooth_w - col_findings_w
    line_h = 5.0

    def draw_table_header() -> None:
        hy = pdf.get_y()
        pdf.set_fill_color(*SURFACE_LIGHT)
        pdf.set_draw_color(*BORDER_LIGHT)
        pdf.set_line_width(0.3)
        pdf.rect(pdf.l_margin, hy, usable_w, 7.0, style="DF")

        pdf.set_font(pdf.font_family, "B", 8.8)
        pdf.set_text_color(*TEAL_PRIMARY)
        pdf.set_xy(pdf.l_margin, hy + 1.0)
        pdf.cell(col_tooth_w, 5.0, pdf.prepare_text("Pieza"), align="C")
        pdf.set_xy(pdf.l_margin + col_tooth_w + 2.0, hy + 1.0)
        pdf.cell(col_findings_w - 4.0, 5.0, pdf.prepare_text("Estado / Hallazgos"))
        pdf.set_xy(pdf.l_margin + col_tooth_w + col_findings_w + 2.0, hy + 1.0)
        pdf.cell(col_notes_w - 4.0, 5.0, pdf.prepare_text("Notas"))
        pdf.set_y(hy + 7.0)

    if pdf.get_y() + 18 > pdf.page_break_trigger:
        pdf.add_page()
    draw_table_header()

    ordered_teeth = sorted(odontogram_teeth, key=lambda item: item.tooth_number)
    for tooth in ordered_teeth:
        findings_text = _format_odontogram_findings(tooth)
        notes_text = tooth.notes.strip() if tooth.notes and tooth.notes.strip() else "—"

        pdf.set_font(pdf.font_family, "", 8.8)
        findings_lines = _estimate_lines(pdf, findings_text, col_findings_w - 4.0)
        notes_lines = _estimate_lines(pdf, notes_text, col_notes_w - 4.0)
        row_h = max(7.0, max(findings_lines, notes_lines) * line_h + 2.6)

        if pdf.get_y() + row_h > pdf.page_break_trigger:
            pdf.add_page()
            draw_table_header()

        ry = pdf.get_y()
        pdf.set_draw_color(*BORDER_LIGHT)
        pdf.set_line_width(0.25)
        pdf.rect(pdf.l_margin, ry, col_tooth_w, row_h)
        pdf.rect(pdf.l_margin + col_tooth_w, ry, col_findings_w, row_h)
        pdf.rect(pdf.l_margin + col_tooth_w + col_findings_w, ry, col_notes_w, row_h)

        # Pieza FDI
        pdf.set_xy(pdf.l_margin, ry + 1.4)
        pdf.set_font(pdf.font_family, "B", 9.0)
        pdf.set_text_color(*SLATE_DARK)
        pdf.cell(col_tooth_w, line_h, pdf.prepare_text(str(tooth.tooth_number)), align="C")

        # Estado / Hallazgos
        pdf.set_xy(pdf.l_margin + col_tooth_w + 2.0, ry + 1.4)
        pdf.set_font(pdf.font_family, "", 8.8)
        pdf.set_text_color(*SLATE_DARK)
        pdf.multi_cell(col_findings_w - 4.0, line_h, pdf.prepare_text(findings_text))

        # Notas
        pdf.set_xy(pdf.l_margin + col_tooth_w + col_findings_w + 2.0, ry + 1.4)
        pdf.set_text_color(*(SLATE_DARK if notes_text != "—" else SLATE_MUTED))
        pdf.multi_cell(col_notes_w - 4.0, line_h, pdf.prepare_text(notes_text))

        pdf.set_y(ry + row_h)

    pdf.ln(6.0)


def generate_patient_history_pdf(
    patient: Patient,
    anamnesis: Anamnesis | None,
    records: list[ClinicalRecord],
    doctor: User,
    include_technical_notes: bool = False,
    odontogram_teeth: list[OdontogramTooth] | None = None,
) -> bytes:
    """Genera el PDF de historia clínica completa; technical_notes solo si se solicita explícitamente."""
    pdf = ClinicBasePDF(
        doctor=doctor,
        document_title="Historia Clínica del Paciente",
    )
    pdf.add_page()

    # 1. Datos personales
    detail_rows = _build_patient_identity_rows(patient)
    detail_rows.append(("Teléfono:", patient.phone))
    if patient.email:
        detail_rows.append(("Correo electrónico:", patient.email))
    if patient.address:
        detail_rows.append(("Dirección:", patient.address))
    detail_rows.append(("Fecha de emisión:", _format_clinic_datetime(None)))
    _draw_detail_box(pdf, detail_rows)

    # 2. Motivo de consulta inicial
    _draw_section_heading(pdf, "Motivo de consulta")
    consultation_text = (
        patient.consultation_reason.strip()
        if patient.consultation_reason and patient.consultation_reason.strip()
        else "Sin motivo de consulta registrado."
    )
    pdf.set_x(pdf.l_margin)
    pdf.set_font(pdf.font_family, "", 9.8)
    pdf.set_text_color(
        *(SLATE_DARK if patient.consultation_reason and patient.consultation_reason.strip() else SLATE_MUTED)
    )
    pdf.multi_cell(0, 5.8, pdf.prepare_text(consultation_text))
    pdf.ln(5.5)

    # 3. Anamnesis y alertas médicas destacadas
    _draw_section_heading(pdf, "Anamnesis y Alertas Médicas")
    if anamnesis is None:
        pdf.set_x(pdf.l_margin)
        pdf.set_font(pdf.font_family, "", 9.5)
        pdf.set_text_color(*SLATE_MUTED)
        pdf.multi_cell(0, 5.8, pdf.prepare_text("Sin anamnesis registrada."))
        pdf.ln(5.5)
    else:
        alerts: list[str] = []
        if anamnesis.allergies and anamnesis.allergies.strip():
            alerts.append(f"Alergias: {anamnesis.allergies.strip()}")
        if anamnesis.chronic_conditions and anamnesis.chronic_conditions.strip():
            alerts.append(f"Condiciones crónicas: {anamnesis.chronic_conditions.strip()}")
        if anamnesis.takes_anticoagulants:
            alerts.append("Paciente bajo tratamiento anticoagulante")
        if anamnesis.is_pregnant:
            alerts.append("Paciente embarazada")

        if alerts:
            usable_w = pdf.w - pdf.l_margin - pdf.r_margin
            alert_body = "  |  ".join(alerts)
            alert_lines = _estimate_lines(pdf, alert_body, usable_w - 8)
            alert_h = 8.0 + alert_lines * 5.2
            if pdf.get_y() + alert_h > pdf.page_break_trigger:
                pdf.add_page()

            ay = pdf.get_y()
            pdf.set_fill_color(*DANGER_BG)
            pdf.set_draw_color(*DANGER_BORDER)
            pdf.set_line_width(0.35)
            pdf.rect(pdf.l_margin, ay, usable_w, alert_h, style="DF")

            pdf.set_xy(pdf.l_margin + 4, ay + 2.2)
            pdf.set_font(pdf.font_family, "B", 9.5)
            pdf.set_text_color(*DANGER_TEXT)
            pdf.cell(0, 5, pdf.prepare_text("ALERTAS MÉDICAS RELEVANTES"))

            pdf.set_xy(pdf.l_margin + 4, ay + 7.2)
            pdf.set_font(pdf.font_family, "", 9.2)
            pdf.multi_cell(usable_w - 8, 5.0, pdf.prepare_text(alert_body))
            pdf.set_y(ay + alert_h + 4.5)

        anamnesis_rows = [
            ("Alergias:", (anamnesis.allergies or "").strip() or "Ninguna reportada"),
            ("Enfermedades crónicas:", (anamnesis.chronic_conditions or "").strip() or "Ninguna reportada"),
            ("Medicación actual:", (anamnesis.current_medications or "").strip() or "Ninguna reportada"),
            ("Anticoagulantes:", "Sí" if anamnesis.takes_anticoagulants else "No"),
            ("Embarazo:", "Sí" if anamnesis.is_pregnant else "No"),
        ]
        if anamnesis.medical_notes and anamnesis.medical_notes.strip():
            anamnesis_rows.append(("Observaciones médicas:", anamnesis.medical_notes.strip()))
        _draw_detail_box(pdf, anamnesis_rows)

    # 4. Resumen del Odontograma (FDI)
    _draw_section_heading(pdf, "Resumen del Odontograma (FDI)")
    if not odontogram_teeth:
        pdf.set_x(pdf.l_margin)
        pdf.set_font(pdf.font_family, "", 9.5)
        pdf.set_text_color(*SLATE_MUTED)
        pdf.multi_cell(
            0,
            5.8,
            pdf.prepare_text("Sin hallazgos registrados en el odontograma."),
        )
        pdf.ln(5.5)
    else:
        _draw_odontogram_table(pdf, odontogram_teeth)

    # 5. Historial de evoluciones clínicas en orden descendente
    _draw_section_heading(pdf, "Historial de Evoluciones Clínicas")
    if not records:
        pdf.set_x(pdf.l_margin)
        pdf.set_font(pdf.font_family, "", 9.5)
        pdf.set_text_color(*SLATE_MUTED)
        pdf.multi_cell(0, 5.8, pdf.prepare_text("Sin evoluciones clínicas registradas."))
    else:
        ordered_records = sorted(
            records,
            key=lambda r: (r.created_at or r.visit_date, r.id),
            reverse=True,
        )
        usable_w = pdf.w - pdf.l_margin - pdf.r_margin
        for idx, rec in enumerate(ordered_records, start=1):
            if pdf.get_y() + 26 > pdf.page_break_trigger:
                pdf.add_page()

            visit_str = rec.visit_date.strftime("%d/%m/%Y %H:%M")
            header_title = f"{idx}. {visit_str}  —  {rec.procedure_performed}"
            if rec.tooth_number and rec.tooth_number.strip():
                header_title += f" (Pieza {rec.tooth_number.strip()})"

            pdf.set_fill_color(*SURFACE_LIGHT)
            pdf.set_draw_color(*BORDER_LIGHT)
            pdf.set_x(pdf.l_margin)
            pdf.set_font(pdf.font_family, "B", 9.8)
            pdf.set_text_color(*SLATE_DARK)
            pdf.multi_cell(usable_w, 6.2, pdf.prepare_text(header_title), border=1, fill=True)
            pdf.ln(2.0)

            # Orden clínico obligatorio: 1. Diagnóstico -> 2. Nota técnica (solo si se autorizó) -> 3. Indicaciones
            blocks: list[tuple[str, str | None]] = [
                ("Diagnóstico:", rec.patient_diagnosis),
            ]
            if include_technical_notes:
                blocks.append(("Nota técnica (uso interno):", rec.technical_notes))
            blocks.append(("Indicaciones para el paciente:", rec.care_instructions))

            has_block = False
            for label, body in blocks:
                if body and body.strip():
                    has_block = True
                    pdf.set_x(pdf.l_margin + 3)
                    pdf.set_font(pdf.font_family, "B", 9.0)
                    pdf.set_text_color(*TEAL_PRIMARY)
                    pdf.cell(0, 5.0, pdf.prepare_text(label))
                    pdf.ln(4.8)

                    pdf.set_x(pdf.l_margin + 3)
                    pdf.set_font(pdf.font_family, "", 9.3)
                    pdf.set_text_color(*SLATE_DARK)
                    pdf.multi_cell(usable_w - 3, 5.2, pdf.prepare_text(body.strip()))
                    pdf.ln(1.8)

            if not has_block:
                pdf.set_x(pdf.l_margin + 3)
                pdf.set_font(pdf.font_family, "", 9.0)
                pdf.set_text_color(*SLATE_MUTED)
                pdf.cell(0, 5.0, pdf.prepare_text("Sin detalles adicionales registrados."))
                pdf.ln(4.5)

            pdf.ln(3.5)

    return bytes(pdf.output())


def generate_prescription_pdf(
    document: ClinicalDocument,
    patient: Patient,
    doctor: User,
) -> bytes:
    """Genera un PDF formal de Récipe / Receta Médica con firma del odontólogo."""
    pdf = ClinicBasePDF(
        doctor=doctor,
        document_title="Récipe / Receta Médica",
    )
    pdf.add_page()

    detail_rows = [
        ("Fecha de emisión:", _format_clinic_datetime(document.created_at)),
        *_build_patient_identity_rows(patient),
    ]
    _draw_detail_box(pdf, detail_rows)

    _draw_section_heading(pdf, f"Rx — {document.title}")
    pdf.set_x(pdf.l_margin)
    pdf.set_font(pdf.font_family, "", 10.2)
    pdf.set_text_color(*SLATE_DARK)
    pdf.multi_cell(0, 6.2, pdf.prepare_text(document.content.strip()))

    _draw_single_signature_block(pdf, doctor)
    return bytes(pdf.output())


def generate_consent_pdf(
    document: ClinicalDocument,
    patient: Patient,
    doctor: User,
) -> bytes:
    """Genera un PDF formal de Consentimiento Informado con doble firma al pie."""
    pdf = ClinicBasePDF(
        doctor=doctor,
        document_title="Consentimiento Informado",
    )
    pdf.add_page()

    detail_rows = [
        ("Fecha:", _format_clinic_datetime(document.created_at)),
        *_build_patient_identity_rows(patient),
    ]
    _draw_detail_box(pdf, detail_rows)

    _draw_section_heading(pdf, document.title)
    pdf.set_x(pdf.l_margin)
    pdf.set_font(pdf.font_family, "", 9.8)
    pdf.set_text_color(*SLATE_DARK)
    pdf.multi_cell(0, 6.0, pdf.prepare_text(document.content.strip()))

    _draw_consent_signature_block(pdf, patient, doctor)
    return bytes(pdf.output())


def build_whatsapp_indications_link(
    record: ClinicalRecord,
    patient: Patient,
    doctor: User,
) -> dict[str, str]:
    """Construye el mensaje amable para el paciente y su enlace wa.me (sin notas técnicas)."""
    clinic_name = doctor.clinic_name or "Consultorio Odontológico"
    doctor_label = _format_doctor_label(doctor)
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
