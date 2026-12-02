import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'

const RAY_COUNT = 6

function getLayout() {
  if (window.matchMedia('(max-width: 650px)').matches) return 'mobile'
  if (window.matchMedia('(max-width: 1000px)').matches) return 'tablet'
  return 'desktop'
}

export default function AIMatchSphere({ title }) {
  const mountRef = useRef(null)
  const [layout, setLayout] = useState('desktop')
  const [webglFailed, setWebglFailed] = useState(false)

  useEffect(() => {
    const updateLayout = () => setLayout(getLayout())
    updateLayout()
    window.addEventListener('resize', updateLayout)
    return () => window.removeEventListener('resize', updateLayout)
  }, [])

  useEffect(() => {
    const container = mountRef.current
    if (!container) return undefined

    let renderer
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'low-power',
      })
    } catch (error) {
      console.error('Unable to initialize the AI matchmaking 3D sphere.', error)
      setWebglFailed(true)
      return undefined
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
    renderer.setClearColor(0x000000, 0)
    container.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 30)
    camera.position.set(0, 0, 5.2)

    const geometries = new Set()
    const materials = new Set()
    const createGeometry = (geometry) => {
      geometries.add(geometry)
      return geometry
    }
    const createMaterial = (material) => {
      materials.add(material)
      return material
    }

    scene.add(new THREE.AmbientLight(0xc9c1ff, 1.2))
    const violetLight = new THREE.PointLight(0x925bff, 3.5, 7)
    violetLight.position.set(-1.5, 1.7, 2.4)
    scene.add(violetLight)
    const aquaLight = new THREE.PointLight(0x41e7d0, 2.8, 7)
    aquaLight.position.set(1.8, -0.8, 2)
    scene.add(aquaLight)

    const rays = []
    const tracerGeometry = createGeometry(new THREE.SphereGeometry(0.024, 12, 12))
    const rayColors = [-1, 1].map((side) => (
      createMaterial(new THREE.MeshBasicMaterial({
        color: side < 0 ? 0xb69aff : 0x80f4df,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }))
    ))

    for (let sideIndex = 0; sideIndex < 2; sideIndex += 1) {
      const side = sideIndex === 0 ? -1 : 1
      const colorIndex = sideIndex
      const color = side < 0 ? 0xa581ff : 0x55e6ce

      for (let index = 0; index < RAY_COUNT; index += 1) {
        const offset = index - (RAY_COUNT - 1) / 2
        let start
        let control
        let end

        if (layout === 'mobile') {
          const direction = side < 0 ? 1 : -1
          const x = offset * 0.11
          const z = (index % 2 === 0 ? 1 : -1) * (0.06 + Math.abs(offset) * 0.025)
          const endY = direction * Math.sqrt(0.82 ** 2 - x ** 2 - z ** 2)
          start = new THREE.Vector3(x * 1.8, direction * 2.05, z * 1.5)
          control = new THREE.Vector3(x * 1.45, direction * 1.35, z + 0.14)
          end = new THREE.Vector3(x, endY, z)
        } else {
          const y = layout === 'tablet' ? 0.38 + offset * 0.08 : offset * 0.15
          const z = (index % 2 === 0 ? 1 : -1) * (0.08 + Math.abs(offset) * 0.035)
          const endX = Math.sqrt(0.82 ** 2 - y ** 2 - z ** 2)

          if (layout === 'tablet') {
            start = new THREE.Vector3(side * 3.4, 1.85 + offset * 0.03, z * 0.6)
            control = new THREE.Vector3(side * 1.75, 1.15 + offset * 0.05, z + 0.13)
          } else {
            start = new THREE.Vector3(side * 3.5, y * 1.15, z * 0.6)
            control = new THREE.Vector3(side * 1.75, y + offset * 0.055, z + 0.14)
          }

          end = new THREE.Vector3(side * endX, y, z)
        }

        const curve = new THREE.QuadraticBezierCurve3(start, control, end)
        const glowMaterial = createMaterial(new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.2,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        }))
        const coreMaterial = createMaterial(new THREE.MeshBasicMaterial({
          color: side < 0 ? 0xd4c4ff : 0xb1fff0,
          transparent: true,
          opacity: 0.82,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        }))

        scene.add(new THREE.Mesh(
          createGeometry(new THREE.TubeGeometry(curve, 40, 0.017, 6, false)),
          glowMaterial,
        ))
        scene.add(new THREE.Mesh(
          createGeometry(new THREE.TubeGeometry(curve, 40, 0.004, 5, false)),
          coreMaterial,
        ))

        const tracer = new THREE.Mesh(tracerGeometry, rayColors[colorIndex])
        scene.add(tracer)
        rays.push({ curve, tracer, phase: index / RAY_COUNT })
      }
    }

    const sphereGroup = new THREE.Group()
    scene.add(sphereGroup)

    const haloMaterial = createMaterial(new THREE.MeshBasicMaterial({
      color: 0x7549db,
      transparent: true,
      opacity: 0.09,
      side: THREE.BackSide,
      depthWrite: false,
    }))
    sphereGroup.add(new THREE.Mesh(
      createGeometry(new THREE.SphereGeometry(1.02, 40, 32)),
      haloMaterial,
    ))

    const shellMaterial = createMaterial(new THREE.MeshPhysicalMaterial({
      color: 0x4c328e,
      emissive: 0x361478,
      emissiveIntensity: 0.7,
      metalness: 0.34,
      roughness: 0.24,
      clearcoat: 0.9,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    }))
    sphereGroup.add(new THREE.Mesh(
      createGeometry(new THREE.SphereGeometry(0.82, 56, 44)),
      shellMaterial,
    ))

    const wireMaterial = createMaterial(new THREE.MeshBasicMaterial({
      color: 0xc3a7ff,
      transparent: true,
      opacity: 0.34,
      wireframe: true,
      depthWrite: false,
    }))
    sphereGroup.add(new THREE.Mesh(
      createGeometry(new THREE.SphereGeometry(0.84, 20, 14)),
      wireMaterial,
    ))

    const coreMaterial = createMaterial(new THREE.MeshBasicMaterial({
      color: 0x7e42e8,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }))
    sphereGroup.add(new THREE.Mesh(
      createGeometry(new THREE.SphereGeometry(0.61, 40, 32)),
      coreMaterial,
    ))

    const violetRingMaterial = createMaterial(new THREE.MeshBasicMaterial({
      color: 0xc09aff,
      transparent: true,
      opacity: 0.66,
      depthWrite: false,
    }))
    const violetRing = new THREE.Mesh(
      createGeometry(new THREE.TorusGeometry(0.98, 0.009, 8, 96)),
      violetRingMaterial,
    )
    violetRing.rotation.set(1.15, 0.24, 0.18)
    sphereGroup.add(violetRing)

    const aquaRingMaterial = createMaterial(new THREE.MeshBasicMaterial({
      color: 0x6cebd6,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    }))
    const aquaRing = new THREE.Mesh(
      createGeometry(new THREE.TorusGeometry(1.04, 0.006, 8, 96)),
      aquaRingMaterial,
    )
    aquaRing.rotation.set(0.4, 1.2, -0.55)
    sphereGroup.add(aquaRing)

    const resize = () => {
      const { width, height } = container.getBoundingClientRect()
      if (!width || !height) return
      renderer.setSize(width, height, false)
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      renderer.render(scene, camera)
    }

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let frameId = null
    let elapsed = 0
    let previousTime = 0
    const animate = (time) => {
      frameId = requestAnimationFrame(animate)
      const delta = Math.min((time - previousTime) / 1000, 0.05)
      elapsed += delta
      previousTime = time

      sphereGroup.rotation.y = elapsed * 0.24
      sphereGroup.rotation.x = Math.sin(elapsed * 0.32) * 0.12
      violetRing.rotation.z = 0.18 + elapsed * 0.16
      aquaRing.rotation.z = -0.55 - elapsed * 0.12

      rays.forEach(({ curve, tracer, phase }) => {
        const progress = (elapsed * 0.28 + phase) % 1
        tracer.position.copy(curve.getPointAt(progress))
      })

      renderer.render(scene, camera)
    }

    resize()
    if (!reducedMotion) frameId = requestAnimationFrame(animate)

    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(container)

    return () => {
      if (frameId !== null) cancelAnimationFrame(frameId)
      resizeObserver.disconnect()
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement)
      }
      geometries.forEach((geometry) => geometry.dispose())
      materials.forEach((material) => material.dispose())
      renderer.dispose()
    }
  }, [layout])

  return (
    <div
      className={`ai-match__sphere-stage${webglFailed ? ' ai-match__sphere-stage--fallback' : ''}`}
      role="img"
      aria-label="Animated 3D AI sphere connecting startup and investor"
    >
      <div className="ai-match__sphere-scene" ref={mountRef} aria-hidden="true" />
      {webglFailed && <div className="ai-match__sphere-fallback" aria-hidden="true" />}
      <div className="ai-match__sphere-label" aria-hidden="true">
        <span>AI</span>
        <small>{title}</small>
      </div>
    </div>
  )
}
