import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown } from 'lucide-react'

/**
 * Menú desplegable personalizado y accesible que reemplaza los <select> nativos
 * para mantener coherencia visual con el tema claro/oscuro y la paleta activa.
 */
export function CustomSelect({
  options = [],
  value,
  onChange,
  placeholder = 'Seleccionar...',
  disabled = false,
  id,
  ariaLabel,
  className = '',
  variant = 'default',
}) {
  const generatedId = useId()
  const listboxId = `${id || generatedId}-listbox`

  const triggerRef = useRef(null)
  const menuRef = useRef(null)

  const [isOpen, setIsOpen] = useState(false)
  const [highlightedIndex, setHighlightedIndex] = useState(-1)
  const [menuStyle, setMenuStyle] = useState({
    top: 0,
    bottom: 'auto',
    left: 0,
    minWidth: 160,
    maxHeight: 240,
    openUpward: false,
  })

  const selectedOption = options.find(
    (opt) => String(opt.value) === String(value),
  )

  const computeMenuPosition = useCallback(() => {
    const trigger = triggerRef.current
    if (!trigger) return

    const rect = trigger.getBoundingClientRect()
    const viewportHeight = window.innerHeight
    const gap = 6
    const maxAllowedHeight = 240
    const spaceBelow = viewportHeight - rect.bottom - gap - 12
    const spaceAbove = rect.top - gap - 12

    const openUpward = spaceBelow < 180 && spaceAbove > spaceBelow
    const availableSpace = openUpward ? spaceAbove : spaceBelow
    const maxHeight = Math.max(120, Math.min(maxAllowedHeight, availableSpace))

    const minWidth = variant === 'embedded' ? Math.max(rect.width, 130) : rect.width
    const left = Math.min(
      rect.left,
      Math.max(8, window.innerWidth - minWidth - 8),
    )

    setMenuStyle({
      top: openUpward ? 'auto' : `${rect.bottom + gap}px`,
      bottom: openUpward ? `${viewportHeight - rect.top + gap}px` : 'auto',
      left,
      minWidth,
      maxHeight,
      openUpward,
    })
  }, [variant])

  const openMenu = () => {
    if (disabled || options.length === 0) return
    computeMenuPosition()
    const currentIdx = options.findIndex(
      (opt) => String(opt.value) === String(value),
    )
    setHighlightedIndex(currentIdx >= 0 ? currentIdx : 0)
    setIsOpen(true)
  }

  const closeMenu = useCallback(() => {
    setIsOpen(false)
    setHighlightedIndex(-1)
  }, [])

  const selectOption = (option) => {
    onChange(option.value)
    closeMenu()
    triggerRef.current?.focus()
  }

  // Cierra al hacer clic fuera o presionar Escape, y reposiciona al hacer scroll/resize
  useEffect(() => {
    if (!isOpen) return

    const handlePointerDown = (event) => {
      const target = event.target
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return
      }
      closeMenu()
    }

    const handleKeyDownGlobal = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        closeMenu()
        triggerRef.current?.focus()
      }
    }

    const handleScrollOrResize = () => {
      computeMenuPosition()
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDownGlobal)
    window.addEventListener('resize', handleScrollOrResize)
    window.addEventListener('scroll', handleScrollOrResize, true)

    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDownGlobal)
      window.removeEventListener('resize', handleScrollOrResize)
      window.removeEventListener('scroll', handleScrollOrResize, true)
    }
  }, [isOpen, closeMenu, computeMenuPosition])

  const handleTriggerKeyDown = (event) => {
    if (disabled) return

    if (!isOpen) {
      if (
        event.key === 'ArrowDown' ||
        event.key === 'ArrowUp' ||
        event.key === 'Enter' ||
        event.key === ' '
      ) {
        event.preventDefault()
        openMenu()
      }
      return
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setHighlightedIndex((prev) =>
        prev < options.length - 1 ? prev + 1 : 0,
      )
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setHighlightedIndex((prev) =>
        prev > 0 ? prev - 1 : options.length - 1,
      )
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      if (highlightedIndex >= 0 && options[highlightedIndex]) {
        selectOption(options[highlightedIndex])
      }
    } else if (event.key === 'Tab') {
      closeMenu()
    }
  }

  const triggerClassName = [
    'custom-select-trigger',
    variant === 'embedded' ? 'custom-select-embedded' : 'custom-select-default',
    isOpen ? 'is-open' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={`custom-select-wrapper ${variant === 'embedded' ? 'is-embedded' : ''}`}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-controls={isOpen ? listboxId : undefined}
        aria-label={ariaLabel}
        className={triggerClassName}
        disabled={disabled}
        onClick={() => (isOpen ? closeMenu() : openMenu())}
        onKeyDown={handleTriggerKeyDown}
      >
        <span
          className={`custom-select-value ${
            !selectedOption ? 'is-placeholder' : ''
          }`}
        >
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          size={16}
          className={`custom-select-chevron ${isOpen ? 'is-rotated' : ''}`}
          aria-hidden="true"
        />
      </button>

      {isOpen &&
        createPortal(
          <ul
            ref={menuRef}
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel}
            className={`custom-select-menu ${
              menuStyle.openUpward ? 'opens-upward' : ''
            }`}
            style={{
              position: 'fixed',
              top: menuStyle.top,
              bottom: menuStyle.bottom,
              left: `${menuStyle.left}px`,
              minWidth: `${menuStyle.minWidth}px`,
              maxHeight: `${menuStyle.maxHeight}px`,
            }}
          >
            {options.map((option, index) => {
              const isSelected = String(option.value) === String(value)
              const isHighlighted = index === highlightedIndex

              return (
                <li
                  key={String(option.value)}
                  role="option"
                  aria-selected={isSelected}
                  className={[
                    'custom-select-option',
                    isSelected ? 'is-selected' : '',
                    isHighlighted ? 'is-highlighted' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onMouseEnter={() => setHighlightedIndex(index)}
                  onMouseDown={(event) => {
                    // Evita perder el foco antes de seleccionar la opción
                    event.preventDefault()
                    selectOption(option)
                  }}
                >
                  <span>{option.label}</span>
                  {isSelected && (
                    <Check
                      size={15}
                      className="custom-select-check"
                      aria-hidden="true"
                    />
                  )}
                </li>
              )
            })}
          </ul>,
          document.body,
        )}
    </div>
  )
}
