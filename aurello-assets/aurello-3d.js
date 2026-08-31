import * as THREE from 'three'

// Aurello 3D — cans + citrus slices
// Keeps layout/GSAP choreography untouched: each <canvas> retains its CSS box.
// 2D painted fallback (inline script in HTML) stays visible until WebGL ready.
// If texture or WebGL fails, fallback remains.

const prefersReduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const dprCap = () => Math.min(window.devicePixelRatio || 1, 2)

document.documentElement.classList.add('has-aurello-3d')

function loadTexture(url) {
  return new Promise((resolve, reject) => {
    const loader = new THREE.TextureLoader()
    loader.setCrossOrigin('anonymous')
    loader.load(
      url,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace
        tex.minFilter = THREE.LinearMipmapLinearFilter
        tex.magFilter = THREE.LinearFilter
        tex.generateMipmaps = true
        tex.anisotropy = 4
        resolve(tex)
      },
      undefined,
      reject
    )
  })
}

function makeRenderer(canvas, alpha = true) {
  try {
    const renderer = new THREE.WebGLRenderer({
      canvas,
      alpha,
      antialias: true,
      powerPreference: 'high-performance'
    })
    renderer.setPixelRatio(dprCap())
    renderer.setClearColor(0x000000, 0)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    return renderer
  } catch (e) {
    console.warn('[aurello-3d] WebGLRenderer failed', e)
    return null
  }
}

function fitRenderer(renderer, canvas, camera) {
  const rect = canvas.getBoundingClientRect()
  const w = Math.max(1, Math.round(rect.width * dprCap()))
  const h = Math.max(1, Math.round(rect.height * dprCap()))
  const needResize = canvas.width !== w || canvas.height !== h
  if (needResize) {
    renderer.setSize(rect.width, rect.height, false)
    canvas.width = w
    canvas.height = h
  }
  if (camera) {
    if (camera.isPerspectiveCamera) {
      camera.aspect = rect.width / Math.max(1, rect.height)
      camera.updateProjectionMatrix()
    } else if (camera.isOrthographicCamera) {
      const aspect = rect.width / Math.max(1, rect.height)
      const frustum = 2
      camera.left = -frustum * aspect
      camera.right = frustum * aspect
      camera.top = frustum
      camera.bottom = -frustum
      camera.updateProjectionMatrix()
    }
  }
  return needResize
}

// ---------- CANS ----------
// Use flat plane with MeshBasicMaterial so the photograph is reproduced pixel-perfect.
// Keeps exact aspect, preserves transparency, needs no lights. This matches the 2D fallback
// and avoids the black-cylinder problem from wrapping a flat label onto a CylinderGeometry.
async function setupCan(canvas) {
  const url = canvas.dataset.can3d
  if (!url) return
  const renderer = makeRenderer(canvas, true)
  if (!renderer) return

  const scene = new THREE.Scene()
  // Orthographic keeps the image undistorted regardless of container aspect
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10)
  camera.position.set(0, 0, 2)
  camera.lookAt(0, 0, 0)

  let canGroup = new THREE.Group()
  scene.add(canGroup)

  // soft elliptical shadow under the can (same tone as page)
  const shadowGeo = new THREE.CircleGeometry(0.58, 32)
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x731f17, transparent: true, opacity: 0.13 })
  const shadow = new THREE.Mesh(shadowGeo, shadowMat)
  shadow.scale.set(1.15, 0.48, 1)
  shadow.position.y = -0.88
  canGroup.add(shadow)

  let canMesh = null
  let rafId = 0
  let t = Math.random() * Math.PI * 2
  let isVisible = true
  let destroyed = false

  const baseRotationY = 0
  const baseRotationZ = -0.03

  const observer = new IntersectionObserver(
    (entries) => {
      isVisible = entries[0]?.isIntersecting ?? true
      if (isVisible && !prefersReduced && !destroyed && canMesh) ensureLoop()
      if (isVisible && canMesh) {
        fitRenderer(renderer, canvas, camera)
        renderer.render(scene, camera)
      }
    },
    { threshold: 0 }
  )
  observer.observe(canvas)

  const onVisibility = () => {
    if (document.hidden) {
      if (rafId) cancelAnimationFrame(rafId)
      rafId = 0
    } else if (isVisible && !prefersReduced && canMesh) ensureLoop()
  }
  document.addEventListener('visibilitychange', onVisibility)

  const updateCameraForMesh = (tex) => {
    const rect = canvas.getBoundingClientRect()
    const vw = Math.max(1, rect.width)
    const vh = Math.max(1, rect.height)
    const canvasAspect = vw / vh
    const texAspect = tex.image.width / tex.image.height
    // Fit the plane inside an orthographic frustum that mimics object-fit:contain
    const viewH = 1.85
    const viewW = viewH * canvasAspect
    camera.left = -viewW
    camera.right = viewW
    camera.top = viewH
    camera.bottom = -viewH
    camera.updateProjectionMatrix()
    // Scale plane to contain with a tiny margin (0.96) so drop-shadow not clipped
    const planeH = viewH * 1.68
    const planeW = planeH * texAspect
    if (canMesh) {
      canMesh.scale.set(1, 1, 1)
      // geometry is unit plane 1x1, we scale to desired size
      const scaleX = planeW
      const scaleY = planeH
      canMesh.scale.set(scaleX, scaleY, 1)
    }
  }

  const onResize = () => {
    if (canMesh && canMesh.material.map) updateCameraForMesh(canMesh.material.map)
    fitRenderer(renderer, canvas, camera)
    renderer.render(scene, camera)
  }
  window.addEventListener('resize', onResize, { passive: true })

  fitRenderer(renderer, canvas, camera)
  renderer.render(scene, camera)

  try {
    const tex = await loadTexture(url)
    tex.wrapS = THREE.ClampToEdgeWrapping
    tex.wrapT = THREE.ClampToEdgeWrapping
    tex.repeat.set(1, 1)
    tex.needsUpdate = true

    const geo = new THREE.PlaneGeometry(1, 1)
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false
    })
    canMesh = new THREE.Mesh(geo, mat)
    // slight 3D tilt to keep the “floating can” feel without needing lights
    canMesh.position.z = 0.02
    canGroup.add(canMesh)

    updateCameraForMesh(tex)
    fitRenderer(renderer, canvas, camera)
    renderer.render(scene, camera)
    if (!prefersReduced) ensureLoop()
    // force one more layout pass after images/fonts load
    setTimeout(() => {
      updateCameraForMesh(tex)
      fitRenderer(renderer, canvas, camera)
      renderer.render(scene, camera)
    }, 300)
  } catch (e) {
    console.warn('[aurello-3d] can texture failed', url, e)
    return
  }

  function ensureLoop() {
    if (rafId || prefersReduced || !canMesh || document.hidden || !isVisible) return
    const loop = () => {
      rafId = 0
      if (destroyed || document.hidden) return
      t += 0.006
      const idleY = Math.sin(t * 0.7) * 0.045
      const idleR = Math.sin(t * 0.42) * 0.02
      const idleZ = Math.sin(t * 0.35) * 0.025
      canGroup.position.y = idleY
      canGroup.rotation.z = baseRotationZ + idleR
      canGroup.rotation.y = baseRotationY + idleZ
      // keep can facing camera; add micro depth
      canMesh.rotation.y = Math.sin(t * 0.33) * 0.045
      canMesh.rotation.x = Math.sin(t * 0.28) * 0.02
      shadow.material.opacity = 0.11 + Math.sin(t * 0.9) * 0.02
      shadow.scale.set(1.15 + Math.sin(t * 0.6) * 0.05, 0.48, 1)

      fitRenderer(renderer, canvas, camera)
      renderer.render(scene, camera)
      if (!destroyed && isVisible && !prefersReduced && !document.hidden) {
        rafId = requestAnimationFrame(loop)
      }
    }
    rafId = requestAnimationFrame(loop)
  }

  // subtle parallax on mousemove for journey/hero
  if (!prefersReduced) {
    const hoverRoot = canvas.closest('.journey-can')
    const target = hoverRoot || canvas.closest('.hero-can-motion') || canvas
    const interactive = hoverRoot || canvas.closest('.can-product-card') ? target : null
    if (interactive) {
      target.addEventListener('mousemove', (e) => {
        const r = target.getBoundingClientRect()
        const nx = ((e.clientX - r.left) / r.width - 0.5) * 2
        const ny = ((e.clientY - r.top) / r.height - 0.5) * 2
        canGroup.rotation.y = nx * 0.14
        canGroup.rotation.x = ny * -0.06
      })
      target.addEventListener('mouseleave', () => {
        canGroup.rotation.y = baseRotationY
        canGroup.rotation.x = 0
      })
    }
  }

  canvas._aurelloDestroy = () => {
    destroyed = true
    if (rafId) cancelAnimationFrame(rafId)
    observer.disconnect()
    window.removeEventListener('resize', onResize)
    document.removeEventListener('visibilitychange', onVisibility)
    renderer.dispose()
    if (canMesh) {
      canMesh.geometry.dispose()
      if (canMesh.material.map) canMesh.material.map.dispose()
      canMesh.material.dispose()
    }
    shadow.geometry.dispose()
    shadow.material.dispose()
  }
}

// ---------- CITRUS ----------
async function setupCitrus(canvas) {
  const url = canvas.dataset.citrusSrc
  const mode = canvas.dataset.citrus3d // single | hero | page
  if (!url) return
  const renderer = makeRenderer(canvas, true)
  if (!renderer) return

  const scene = new THREE.Scene()
  // Use orthographic for citrus to keep slices crisp and not perspective-warped
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10)
  camera.position.set(0, 0, 2)

  let rafId = 0
  let destroyed = false
  let t = Math.random() * 100
  let slices = []
  let isVisible = true

  const observer = new IntersectionObserver(
    (entries) => {
      const nowVisible = entries[0]?.isIntersecting ?? true
      // page field is fixed; keep rendering even when out of view for continuous fall
      if (mode === 'page') isVisible = true
      else isVisible = nowVisible
      if (isVisible && !prefersReduced && slices.length) ensureLoop()
      else if (!isVisible && rafId) {
        cancelAnimationFrame(rafId)
        rafId = 0
      }
    },
    { threshold: 0 }
  )
  observer.observe(canvas)

  const onVisibility = () => {
    if (document.hidden && rafId) {
      cancelAnimationFrame(rafId)
      rafId = 0
    } else if (!document.hidden && isVisible && !prefersReduced && slices.length) ensureLoop()
  }
  document.addEventListener('visibilitychange', onVisibility)

  const onResize = () => {
    const rect = canvas.getBoundingClientRect()
    const aspect = rect.width / Math.max(1, rect.height)
    if (mode === 'single') {
      camera.left = -1.2
      camera.right = 1.2
      camera.top = 1.2
      camera.bottom = -1.2
    } else {
      camera.left = -aspect * 1.15
      camera.right = aspect * 1.15
      camera.top = 1.15
      camera.bottom = -1.15
    }
    camera.updateProjectionMatrix()
    fitRenderer(renderer, canvas, camera)
  }
  window.addEventListener('resize', onResize, { passive: true })

  // initial camera setup
  {
    const rect = canvas.getBoundingClientRect()
    const aspect = rect.width / Math.max(1, rect.height)
    if (mode === 'single') {
      camera.left = -1.2
      camera.right = 1.2
      camera.top = 1.2
      camera.bottom = -1.2
    } else {
      camera.left = -aspect * 1.15
      camera.right = aspect * 1.15
      camera.top = 1.15
      camera.bottom = -1.15
    }
    camera.updateProjectionMatrix()
  }
  fitRenderer(renderer, canvas, camera)

  try {
    const tex = await loadTexture(url)
    tex.wrapS = THREE.ClampToEdgeWrapping
    tex.wrapT = THREE.ClampToEdgeWrapping

    if (mode === 'single') {
      const geo = new THREE.CircleGeometry(0.92, 64)
      // cut tiny center hole visually via alpha? keep as circle
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false
      })
      const mesh = new THREE.Mesh(geo, mat)
      mesh.rotation.z = -0.18
      scene.add(mesh)
      slices = [{ mesh, baseR: -0.18, speed: 0.003 + Math.random() * 0.002 }]

      // add inner highlight ring
      const ringGeo = new THREE.RingGeometry(0.94, 0.98, 64)
      const ringMat = new THREE.MeshBasicMaterial({ color: 0xfff3d8, transparent: true, opacity: 0.0, side: THREE.DoubleSide })
      const ring = new THREE.Mesh(ringGeo, ringMat)
      scene.add(ring)
    } else {
      const count = mode === 'hero' ? 14 : 18
      const isMobile = window.innerWidth < 800
      const actualCount = isMobile ? Math.round(count * 0.65) : count
      for (let i = 0; i < actualCount; i++) {
        const size = mode === 'hero' ? 0.18 + Math.random() * 0.22 : 0.16 + Math.random() * 0.28
        const geo = new THREE.PlaneGeometry(size, size)
        const mat = new THREE.MeshBasicMaterial({
          map: tex,
          transparent: true,
          side: THREE.DoubleSide,
          depthWrite: false,
          opacity: 0.58 + Math.random() * 0.32
        })
        const mesh = new THREE.Mesh(geo, mat)
        const aspect = canvas.getBoundingClientRect().width / Math.max(1, canvas.getBoundingClientRect().height)
        const xRange = mode === 'hero' ? aspect * 1.05 : aspect * 1.15
        const yRange = 1.15
        mesh.position.set(
          (Math.random() - 0.5) * xRange * 1.8,
          1.2 + Math.random() * yRange * 1.6,
          (Math.random() - 0.5) * 0.5
        )
        mesh.rotation.z = Math.random() * Math.PI * 2
        mesh.userData = {
          size,
          speed: (mode === 'hero' ? 0.0022 : 0.0016) + Math.random() * 0.002,
          drift: (Math.random() - 0.5) * 0.008,
          rotSpeed: (Math.random() - 0.5) * 0.02,
          xRange,
          yRange,
          phase: Math.random() * Math.PI * 2,
          opacityBase: mat.opacity,
          blurJitter: Math.random()
        }
        scene.add(mesh)
        slices.push({ mesh })
      }
    }

    renderer.render(scene, camera)
    if (!prefersReduced) ensureLoop()
  } catch (e) {
    console.warn('[aurello-3d] citrus texture failed', url, e)
    return
  }

  function ensureLoop() {
    if (rafId || prefersReduced || !slices.length || document.hidden) return
    const loop = () => {
      rafId = 0
      if (destroyed || document.hidden) return
      t += 0.016

      if (mode === 'single') {
        const s = slices[0]
        s.mesh.rotation.z += s.speed
        s.mesh.position.y = Math.sin(t * 0.3) * 0.04
        s.mesh.rotation.x = Math.sin(t * 0.2) * 0.06
        s.mesh.rotation.y = Math.cos(t * 0.25) * 0.05
        // subtle scale breathe
        const sc = 1 + Math.sin(t * 0.35) * 0.02
        s.mesh.scale.setScalar(sc)
      } else {
        for (const { mesh } of slices) {
          const d = mesh.userData
          mesh.position.y -= d.speed * (1 + Math.sin(t * 0.1 + d.phase) * 0.18)
          mesh.position.x += d.drift + Math.sin(t * 0.12 + d.phase) * 0.002
          mesh.rotation.z += d.rotSpeed
          mesh.rotation.x = Math.sin(t * 0.2 + d.phase) * 0.1
          // reset when off-screen
          if (mesh.position.y < -1.45) {
            mesh.position.y = 1.45 + Math.random() * 0.4
            mesh.position.x = (Math.random() - 0.5) * d.xRange * 1.85
            mesh.material.opacity = d.opacityBase
          }
          // distance fade at edges for page mode
          if (mode === 'page') {
            const h = Math.abs(mesh.position.x) / d.xRange
            mesh.material.opacity = d.opacityBase * (1 - h * 0.18)
          }
        }
      }

      fitRenderer(renderer, canvas, camera)
      renderer.render(scene, camera)
      if (!destroyed && isVisible && !prefersReduced && !document.hidden) {
        rafId = requestAnimationFrame(loop)
      }
    }
    rafId = requestAnimationFrame(loop)
  }

  canvas._aurelloDestroy = () => {
    destroyed = true
    if (rafId) cancelAnimationFrame(rafId)
    observer.disconnect()
    window.removeEventListener('resize', onResize)
    document.removeEventListener('visibilitychange', onVisibility)
    renderer.dispose()
    slices.forEach(({ mesh }) => {
      mesh.geometry.dispose()
      if (mesh.material.map) mesh.material.map.dispose()
      mesh.material.dispose()
    })
  }
}

// ---------- BOOT ----------
function boot() {
  const canCanvases = [...document.querySelectorAll('canvas[data-can3d]')]
  const citrusCanvases = [...document.querySelectorAll('canvas[data-citrus3d]')]

  // also handle loader-orange generic citrus single without data-citrus3d? already tagged
  canCanvases.forEach((c) => setupCan(c))
  citrusCanvases.forEach((c) => setupCitrus(c))

  // page citrus field visibility toggle (original CSS does opacity, we keep rendering always)
  const pageField = document.querySelector('.page-citrus-field')
  const hero = document.querySelector('.hero')
  if (pageField && hero && !prefersReduced) {
    const toggle = () => {
      const heroBottom = hero.getBoundingClientRect().bottom
      const shouldShow = heroBottom <= window.innerHeight * 0.12
      pageField.classList.toggle('is-visible', shouldShow)
    }
    window.addEventListener('scroll', toggle, { passive: true })
    window.addEventListener('resize', toggle, { passive: true })
    toggle()
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot)
} else {
  boot()
}

// HMR cleanup for Vite
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    document.querySelectorAll('canvas[data-can3d], canvas[data-citrus3d]').forEach((c) => {
      if (c._aurelloDestroy) c._aurelloDestroy()
    })
  })
}
