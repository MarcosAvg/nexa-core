import { describe, expect, it } from 'vitest'

import {
  breadcrumbTrail,
  isDetailRoute,
  mobileHeaderTitle,
  mobileTabs,
  searchNavItems,
  visibleNavItems,
  visibleNavSections,
} from './navigation'

describe('navegación por capacidades', () => {
  it('oculta los módulos sin capacidad y los que no tiene el usuario', () => {
    const items = visibleNavItems(
      (capability) => capability === 'personnel.view',
    )
    const labels = items.map((item) => item.label)
    expect(labels).toContain('Inicio')
    expect(labels).toContain('Personal')
    expect(labels).toContain('Notificaciones')
    expect(labels).not.toContain('Roles')
  })

  it('muestra Por entregar con cualquiera de sus capacidades de consulta', () => {
    for (const capability of [
      'personnel.view',
      'media.view',
      'tickets.view',
    ] as const) {
      const labels = visibleNavItems((item) => item === capability).map(
        (item) => item.label,
      )
      expect(labels).toContain('Por entregar')
    }
    expect(
      visibleNavItems(() => false).map((item) => item.label),
    ).not.toContain('Por entregar')
  })

  it('oculta Estructura y sus accesos al solicitante sin structure.view', () => {
    const requesterCapabilities = [
      'personnel.view',
      'media.view',
      'tickets.view',
      'tickets.create',
    ]
    const labels = visibleNavItems((capability) =>
      requesterCapabilities.includes(capability),
    ).map((item) => item.label)
    expect(labels).not.toContain('Estructura')
    expect(
      mobileTabs((capability) =>
        requesterCapabilities.includes(capability),
      ).map((item) => item.label),
    ).not.toContain('Estructura')
  })

  it('agrupa los módulos visibles por área', () => {
    const sections = visibleNavSections(() => true)
    expect(sections.map((section) => section.label)).toEqual([
      'Operación',
      'Organización',
      'Administración',
      'Cuenta',
    ])
  })
})

describe('navegación del directorio', () => {
  it('muestra el directorio solo con personnel.view', () => {
    expect(
      visibleNavItems((capability) => capability === 'personnel.view').map(
        (item) => item.label,
      ),
    ).toContain('Directorio de contactos')
    expect(
      visibleNavItems(() => false).map((item) => item.label),
    ).not.toContain('Directorio de contactos')
  })
})

describe('navegación móvil', () => {
  it('elige tres destinos primarios en orden de preferencia', () => {
    const tabs = mobileTabs(() => true)
    expect(tabs.map((tab) => tab.label)).toEqual([
      'Inicio',
      'Tiquets',
      'Personal',
    ])
  })

  it('completa los destinos con los siguientes módulos disponibles', () => {
    const tabs = mobileTabs(
      (capability) =>
        capability === 'personnel.view' || capability === 'media.view',
    )
    expect(tabs.map((tab) => tab.label)).toEqual([
      'Inicio',
      'Personal',
      'Medios',
    ])
  })

  it('solo muestra los destinos permitidos si hay menos de tres', () => {
    const tabs = mobileTabs((capability) => capability === 'personnel.view')
    expect(tabs.map((tab) => tab.label)).toEqual(['Inicio', 'Personal'])
  })
})

describe('rutas del armazón', () => {
  it('reconoce solo el detalle de tiquet como ruta de detalle', () => {
    expect(isDetailRoute('/tiquets/abc')).toBe(true)
    expect(isDetailRoute('/personal/abc')).toBe(false)
    expect(isDetailRoute('/medios/abc')).toBe(false)
    expect(isDetailRoute('/tiquets')).toBe(false)
    expect(isDetailRoute('/administracion/usuarios')).toBe(false)
  })

  it('obtiene el título de la barra móvil', () => {
    expect(mobileHeaderTitle('/tiquets/abc')).toBe('Tiquet')
    expect(mobileHeaderTitle('/personal/abc')).toBe('Nexa')
    expect(mobileHeaderTitle('/medios/abc')).toBe('Nexa')
    expect(mobileHeaderTitle('/personal')).toBe('Nexa')
  })

  it('construye las migas de pan de secciones y administración', () => {
    expect(breadcrumbTrail('/')).toEqual([{ label: 'Inicio' }])
    expect(breadcrumbTrail('/tiquets/abc')).toEqual([
      { label: 'Tiquets', to: '/tiquets' },
      { label: 'Detalle' },
    ])
    expect(breadcrumbTrail('/administracion/usuarios')).toEqual([
      { label: 'Administración' },
      { label: 'Usuarios' },
    ])
    expect(breadcrumbTrail('/notificaciones')).toEqual([
      { label: 'Notificaciones' },
    ])
  })
})

describe('búsqueda de navegación', () => {
  it('filtra los módulos visibles por etiqueta y término vacío', () => {
    const can = (capability: string) =>
      capability === 'personnel.view' || capability === 'tickets.view'
    expect(searchNavItems(can, '').map((item) => item.label)).toEqual([
      'Inicio',
      'Personal',
      'Directorio de contactos',
      'Tiquets',
      'Por entregar',
      'Notificaciones',
    ])
    expect(searchNavItems(can, 'pers').map((item) => item.label)).toEqual([
      'Personal',
    ])
    expect(searchNavItems(can, 'direct').map((item) => item.label)).toEqual([
      'Directorio de contactos',
    ])
    expect(searchNavItems(can, 'TIQUET').map((item) => item.label)).toEqual([
      'Tiquets',
    ])
    expect(searchNavItems(can, 'roles')).toEqual([])
  })
})
