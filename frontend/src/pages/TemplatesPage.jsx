import { useEffect, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  FileText,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { CustomSelect } from '../components/CustomSelect'
import { TemplateFormModal } from '../components/TemplateFormModal'
import {
  deleteTemplate,
  getTemplates,
  seedDefaultTemplates,
} from '../services/templateService'
import { extractApiError } from '../utils/errorMessages'

export function TemplatesPage() {
  const [templates, setTemplates] = useState([])
  const [availableCategories, setAvailableCategories] = useState([])
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [seeding, setSeeding] = useState(false)
  const [deletingId, setDeletingId] = useState(null)
  const [errorMessage, setErrorMessage] = useState('')
  const [feedbackMessage, setFeedbackMessage] = useState('')
  const [refreshTick, setRefreshTick] = useState(0)

  const [modalOpen, setModalOpen] = useState(false)
  const [editingTemplate, setEditingTemplate] = useState(null)

  // Debounce de 300ms para búsqueda
  useEffect(() => {
    const timer = setTimeout(() => {
      const trimmed = searchInput.trim()
      if (trimmed !== debouncedSearch) {
        setLoading(true)
        setDebouncedSearch(trimmed)
      }
    }, 300)

    return () => clearTimeout(timer)
  }, [searchInput, debouncedSearch])

  useEffect(() => {
    let isMounted = true

    getTemplates({
      search: debouncedSearch || undefined,
      category: categoryFilter || undefined,
    })
      .then((list) => {
        if (isMounted) {
          const items = Array.isArray(list) ? list : []
          setTemplates(items)
          setErrorMessage('')

          // Actualiza el catálogo de categorías cuando no hay filtro activo
          if (!categoryFilter && !debouncedSearch) {
            const categories = Array.from(
              new Set(
                items
                  .map((item) => item.category?.trim())
                  .filter(Boolean),
              ),
            ).sort((a, b) => a.localeCompare(b, 'es'))
            setAvailableCategories(categories)
          }
        }
      })
      .catch((error) => {
        if (isMounted) {
          setErrorMessage(
            extractApiError(error, 'No se pudieron cargar las plantillas.'),
          )
        }
      })
      .finally(() => {
        if (isMounted) {
          setLoading(false)
        }
      })

    return () => {
      isMounted = false
    }
  }, [debouncedSearch, categoryFilter, refreshTick])

  const triggerReload = () => {
    setLoading(true)
    setRefreshTick((prev) => prev + 1)
  }

  const handleSeedDefaults = async () => {
    setSeeding(true)
    setErrorMessage('')
    setFeedbackMessage('')

    try {
      await seedDefaultTemplates()
      setFeedbackMessage(
        'Plantillas odontológicas recomendadas cargadas correctamente.',
      )
      setCategoryFilter('')
      setSearchInput('')
      setDebouncedSearch('')
      triggerReload()
    } catch (error) {
      setErrorMessage(
        extractApiError(
          error,
          'No se pudieron cargar las plantillas recomendadas.',
        ),
      )
    } finally {
      setSeeding(false)
    }
  }

  const handleDelete = async (template) => {
    const confirmed = window.confirm(
      `¿Eliminar la plantilla "${template.title}"? Esta acción no se puede deshacer.`,
    )
    if (!confirmed) return

    setDeletingId(template.id)
    setErrorMessage('')
    setFeedbackMessage('')

    try {
      await deleteTemplate(template.id)
      setFeedbackMessage('Plantilla eliminada correctamente.')
      triggerReload()
    } catch (error) {
      setErrorMessage(
        extractApiError(error, 'No se pudo eliminar la plantilla.'),
      )
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Plantillas de Indicaciones</h1>
          <p className="page-subtitle">
            Reutiliza cuidados post-tratamiento al registrar evoluciones
            clínicas, PDFs y mensajes de WhatsApp.
          </p>
        </div>

        <div className="hero-actions">
          <button
            type="button"
            className="btn-outline"
            onClick={handleSeedDefaults}
            disabled={seeding}
          >
            <Sparkles size={16} aria-hidden="true" />
            <span>
              {seeding
                ? 'Cargando...'
                : 'Cargar plantillas recomendadas'}
            </span>
          </button>

          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              setEditingTemplate(null)
              setModalOpen(true)
            }}
          >
            <Plus size={18} aria-hidden="true" />
            <span>Nueva Plantilla</span>
          </button>
        </div>
      </header>

      <section
        className="card-surface toolbar-card"
        aria-label="Filtros de plantillas"
      >
        <div className="search-box">
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            placeholder="Buscar plantilla por título, categoría o contenido..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            aria-label="Buscar plantillas"
          />
        </div>

        {availableCategories.length > 0 && (
          <CustomSelect
            className="category-filter-select"
            value={categoryFilter}
            onChange={(nextCategory) => {
              setLoading(true)
              setCategoryFilter(nextCategory)
            }}
            ariaLabel="Filtrar por categoría"
            placeholder="Todas las categorías"
            options={[
              { value: '', label: 'Todas las categorías' },
              ...availableCategories.map((cat) => ({
                value: cat,
                label: cat,
              })),
            ]}
          />
        )}
      </section>

      {errorMessage && (
        <div className="alert alert-error" role="alert">
          <AlertCircle size={18} aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      {feedbackMessage && (
        <div className="alert alert-success" role="status">
          <CheckCircle2 size={18} aria-hidden="true" />
          <span>{feedbackMessage}</span>
        </div>
      )}

      {loading ? (
        <section className="card-surface empty-state" role="status" aria-live="polite">
          <div className="spinner" aria-hidden="true" />
          <p>Cargando plantillas...</p>
        </section>
      ) : templates.length === 0 ? (
        <section className="card-surface empty-state">
          <FileText size={36} aria-hidden="true" />
          <h3>
            {debouncedSearch || categoryFilter
              ? 'No hay plantillas que coincidan con tu búsqueda'
              : 'Aún no tienes plantillas guardadas'}
          </h3>
          <p>
            {debouncedSearch || categoryFilter
              ? 'Prueba limpiando los filtros o creando una plantilla nueva.'
              : 'Crea tu primera plantilla personalizada o precarga nuestras 5 plantillas odontológicas recomendadas con un clic.'}
          </p>
          {!debouncedSearch && !categoryFilter && (
            <div className="hero-actions" style={{ marginTop: '0.5rem' }}>
              <button
                type="button"
                className="btn-outline"
                onClick={handleSeedDefaults}
                disabled={seeding}
              >
                <Sparkles size={16} aria-hidden="true" />
                <span>
                  {seeding ? 'Cargando...' : 'Cargar 5 recomendadas'}
                </span>
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  setEditingTemplate(null)
                  setModalOpen(true)
                }}
              >
                <Plus size={16} aria-hidden="true" />
                <span>Crear plantilla</span>
              </button>
            </div>
          )}
        </section>
      ) : (
        <section className="templates-grid" aria-label="Listado de plantillas">
          {templates.map((template) => (
            <article key={template.id} className="card-surface template-card">
              <div className="template-card-header">
                <h3>{template.title}</h3>
                {template.category && (
                  <span className="module-badge module-badge-active">
                    {template.category}
                  </span>
                )}
              </div>

              <p className="template-card-preview">{template.content}</p>

              <div className="template-card-actions">
                <button
                  type="button"
                  className="btn-icon-sm"
                  onClick={() => {
                    setEditingTemplate(template)
                    setModalOpen(true)
                  }}
                >
                  <Edit3 size={14} aria-hidden="true" />
                  <span>Editar</span>
                </button>

                <button
                  type="button"
                  className="btn-icon-sm btn-icon-danger"
                  onClick={() => handleDelete(template)}
                  disabled={deletingId === template.id}
                >
                  <Trash2 size={14} aria-hidden="true" />
                  <span>
                    {deletingId === template.id ? 'Eliminando...' : 'Eliminar'}
                  </span>
                </button>
              </div>
            </article>
          ))}
        </section>
      )}

      {modalOpen && (
        <TemplateFormModal
          key={editingTemplate ? `tpl-${editingTemplate.id}` : 'tpl-new'}
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          onSaved={() => {
            setFeedbackMessage(
              editingTemplate
                ? 'Plantilla actualizada correctamente.'
                : 'Plantilla creada correctamente.',
            )
            triggerReload()
          }}
          template={editingTemplate}
        />
      )}
    </>
  )
}
