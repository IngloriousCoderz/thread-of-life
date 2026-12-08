import {
  boardShape,
  bookMatrices,
  bookPose,
  COVER,
  deskShape,
  eyeView,
  foldShape,
  headbandShape,
  multiply,
  orthographic,
  PAGE,
  pagesShape,
  PAPER,
  spineCurve,
  spineShape,
  translation,
  TURNING_HEIGHT,
  unit,
  vertexNormals,
} from "./book-model.js"
import { drawDesk } from "./desk.js"
import { theme, withAlpha } from "./theme.js"

/*
 * The book theme's book, drawn in WebGL 2 on a canvas of its own behind the game's
 * (`stage.js`): the model of `book-model.js` at a moment of its opening, on the
 * desk under the lamp.
 *
 * One shader lights every surface as a Lambert material does (pictures and lights
 * in linear colour, the result back to sRGB), on the side facing the eye. Shadows
 * are not shadow maps: everything that casts one is drawn again flattened along the
 * lamp's light onto what receives it, nearly flat, the desk or the right half of
 * the book, in see-through black; each surface marks its pixels in the stencil, so
 * a shadow falls only where its receiver shows, and only once on each pixel.
 *
 * The pages are printed with a picture of what the plate shows (the game's canvas,
 * paper round it), so the game appears on them as the book opens, and lies exactly
 * over them once it is open.
 */

// the lights: colours in sRGB, times their intensities; the lamp at the top left,
// low enough for the curl of the pages and the edges of the boards to catch it, and
// a little light from the room at the front, on the foot of the book
const AMBIENT = light("#ffffff", 1.1)
const LAMP = { color: light("#ffe9c4", 2.1), towards: unit([-900, 700, -500]) }
const FILL = { color: light("#fff4e0", 0.7), towards: unit([200, 500, 900]) }
const SHADOW = 0.3 // how much a shadow darkens what it falls on
// what marks its pixels in the stencil: shadows fall on these
const DESK = 1
const RIGHT_HALF = 2
const DESK_SIZE = [3200, 2400]
const DESK_PICTURE = [2400, 1800]
const PICTURE_SCALE = 3 // pixels per unit, in the cover's and the paper's pictures
const PAGE_LINES = 26
const NEAR = 100
const FAR = 4000

/**
 * The book's scene on `canvas`, or null where WebGL 2 is missing. `draw` draws it at
 * a moment of the opening; `cover` repaints the cover, `print` what the pages show.
 */
export function createBookScene(canvas) {
  // opaque: the shadows blend over the desk, and must not let the page through
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: true,
    stencil: true,
  })
  if (!gl) return null
  const anisotropy = gl.getExtension("EXT_texture_filter_anisotropic")
  const program = shaderProgram(gl)
  const texture = (picture, map = gl.createTexture()) =>
    upload(gl, anisotropy, map, picture)

  const leather = texture(leatherPicture())
  const materials = {
    leather: { map: leather },
    spine: { map: leather, tint: light("#9a9a9a", 1) },
    edges: { map: texture(edgesPicture()) },
    stitches: { map: texture(stitchesPicture()) },
    desk: { map: texture(deskPicture()) },
    cover: { map: gl.createTexture() },
    printed: { map: gl.createTexture() },
  }
  const pages = document.createElement("canvas")
  pages.width = PAGE.width * 2 * 2
  pages.height = PAGE.depth * 2

  const mesh = () => createMesh(gl, program)
  const desk = mesh()
  reshape(gl, desk, deskShape(...DESK_SIZE))
  desk.mark = DESK
  const back = mesh()
  reshape(gl, back, boardShape())
  back.mark = RIGHT_HALF
  const right = mesh()
  right.mark = RIGHT_HALF
  const frontBoard = mesh()
  reshape(gl, frontBoard, boardShape("cover"))
  const left = mesh()
  const spine = mesh()
  const headbands = [mesh(), mesh()]
  const fold = mesh()
  const book = [back, right, frontBoard, left, spine, ...headbands, fold]
  // what shades the right half as it turns over it
  const turning = [frontBoard, left, fold]

  return {
    /** Paints the cover with `paint(ctx)`, in the cover's units. */
    cover(paint) {
      const picture = document.createElement("canvas")
      picture.width = Math.ceil(COVER.width * PICTURE_SCALE)
      picture.height = Math.ceil(COVER.height * PICTURE_SCALE)
      const ctx = picture.getContext("2d")
      ctx.scale(PICTURE_SCALE, PICTURE_SCALE)
      paint(ctx)
      texture(picture, materials.cover.map)
    },

    /** Prints `plate` (a canvas, or nothing for blank pages) on the pages, paper round it. */
    print(plate) {
      const ctx = pages.getContext("2d")
      const scale = pages.height / PAGE.depth
      ctx.setTransform(scale, 0, 0, scale, 0, 0)
      ctx.fillStyle = theme.desk.book.paper
      ctx.fillRect(0, 0, PAGE.width * 2, PAGE.depth)
      if (plate) {
        ctx.drawImage(
          plate,
          PAPER,
          PAPER,
          PAGE.width * 2 - 2 * PAPER,
          PAGE.depth - 2 * PAPER,
        )
      }
      texture(pages, materials.printed.map)
    },

    /**
     * The book at `t` of its opening, the plate `scale` times its size on a screen
     * `width` by `height` (CSS pixels), centred.
     */
    draw(t, { width, height, scale }) {
      const pose = bookPose(t)
      const matrices = bookMatrices(pose)
      back.matrix = matrices.back
      frontBoard.matrix = matrices.frontBoard
      left.matrix = matrices.left
      for (const part of [right, spine, fold]) part.matrix = matrices.book
      headbands.forEach((band, index) => {
        band.matrix = matrices.headbands[index]
      })
      reshape(gl, right, pagesShape(1, pose.curl, pose.bound))
      reshape(gl, left, pagesShape(-1, pose.curl, pose.bound))
      const curve = spineCurve(pose.swing, pose.joint, 1 - pose.turn)
      reshape(gl, spine, spineShape(curve))
      for (const band of headbands) reshape(gl, band, headbandShape(curve))
      reshape(gl, fold, foldShape(pose.curl, pose.bound, matrices.leftInBook))

      const ratio = Math.min(devicePixelRatio || 1, 2)
      const pixels = [Math.round(width * ratio), Math.round(height * ratio)]
      if (canvas.width !== pixels[0] || canvas.height !== pixels[1]) {
        ;[canvas.width, canvas.height] = pixels
      }
      const projection = orthographic(
        width / 2 / scale,
        height / 2 / scale,
        NEAR,
        FAR,
      )
      render(gl, program, {
        viewProjection: multiply(projection, eyeView(pose.tilt)),
        size: pixels,
        surfaces: [desk, ...book],
        shadows: [
          [DESK, 0, book],
          [RIGHT_HALF, TURNING_HEIGHT, turning],
        ],
        materials,
      })
    },
  }
}

/**
 * The surfaces, each marking its pixels in the stencil, then the shadows, each
 * `[receiver, height, casters]`: the casters flattened along the lamp's light onto
 * the plane at `height`, darkening only the receiver's pixels, each once.
 */
function render(
  gl,
  program,
  { viewProjection, size, surfaces, shadows, materials },
) {
  gl.viewport(0, 0, ...size)
  gl.clearColor(0, 0, 0, 1)
  gl.clearStencil(0)
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT)
  gl.useProgram(program.program)
  const u = program.uniforms
  gl.uniformMatrix4fv(u.viewProjection, false, viewProjection)
  gl.uniform3fv(u.ambient, AMBIENT)
  gl.uniform3fv(u.lampColor, LAMP.color)
  gl.uniform3fv(u.lamp, LAMP.towards)
  gl.uniform3fv(u.fillColor, FILL.color)
  gl.uniform3fv(u.fill, FILL.towards)

  gl.enable(gl.DEPTH_TEST)
  gl.depthMask(true)
  gl.disable(gl.CULL_FACE)
  gl.disable(gl.BLEND)
  gl.enable(gl.STENCIL_TEST)
  gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE)
  gl.uniform1f(u.shadow, 0)
  gl.uniform1f(u.flatten, 0)
  for (const part of surfaces) {
    gl.stencilFunc(gl.ALWAYS, part.mark ?? 0, 0xff)
    drawMesh(gl, program, part, materials)
  }

  gl.disable(gl.DEPTH_TEST)
  gl.depthMask(false)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
  gl.stencilOp(gl.KEEP, gl.KEEP, gl.ZERO)
  gl.uniform1f(u.shadow, SHADOW)
  gl.uniform1f(u.flatten, 1)
  for (const [receiver, height, casters] of shadows) {
    gl.stencilFunc(gl.EQUAL, receiver, 0xff)
    gl.uniform1f(u.plane, height)
    for (const part of casters) drawMesh(gl, program, part)
  }
}

/** A mesh's triangles, each group in its material, or all in black for a shadow. */
function drawMesh(gl, program, part, materials) {
  const u = program.uniforms
  gl.bindVertexArray(part.vao)
  gl.uniformMatrix4fv(u.model, false, part.matrix)
  for (const group of part.groups) {
    if (materials) {
      const material = materials[group.material]
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, material.map)
      gl.uniform3fv(u.tint, material.tint ?? [1, 1, 1])
    }
    gl.drawElements(gl.TRIANGLES, group.count, gl.UNSIGNED_INT, group.start * 4)
  }
}

/** A mesh on the GPU, its shape uploaded later (`reshape`). */
function createMesh(gl, program) {
  const part = {
    vao: gl.createVertexArray(),
    buffers: {
      position: gl.createBuffer(),
      normal: gl.createBuffer(),
      uv: gl.createBuffer(),
      color: gl.createBuffer(),
      index: gl.createBuffer(),
    },
    groups: [],
    matrix: translation(0, 0, 0),
  }
  gl.bindVertexArray(part.vao)
  for (const [name, size] of [
    ["position", 3],
    ["normal", 3],
    ["uv", 2],
    ["color", 1],
  ]) {
    gl.bindBuffer(gl.ARRAY_BUFFER, part.buffers[name])
    const location = program.attributes[name]
    gl.enableVertexAttribArray(location)
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, 0, 0)
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, part.buffers.index)
  gl.bindVertexArray(null)
  return part
}

function reshape(gl, part, shape) {
  const normals = vertexNormals(shape.positions, shape.indices)
  for (const [name, data] of [
    ["position", shape.positions],
    ["normal", normals],
    ["uv", shape.uvs],
    ["color", shape.colors],
  ]) {
    gl.bindBuffer(gl.ARRAY_BUFFER, part.buffers[name])
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.DYNAMIC_DRAW)
  }
  gl.bindVertexArray(part.vao)
  gl.bufferData(
    gl.ELEMENT_ARRAY_BUFFER,
    new Uint32Array(shape.indices),
    gl.DYNAMIC_DRAW,
  )
  gl.bindVertexArray(null)
  part.groups = shape.groups
}

/**
 * The shader: a Lambert surface lit by the room, the lamp and the fill, on the side
 * that faces the eye; or, flattened along the lamp's light onto the plane at
 * `plane`, a shadow.
 */
function shaderProgram(gl) {
  const vertex = `#version 300 es
    in vec3 position;
    in vec3 normal;
    in vec2 uv;
    in float color;
    uniform mat4 model;
    uniform mat4 viewProjection;
    uniform float flatten;
    uniform float plane;
    uniform vec3 lamp;
    out vec3 vNormal;
    out vec2 vUv;
    out float vColor;
    void main() {
      vec4 world = model * vec4(position, 1.0);
      if (flatten > 0.5) {
        world.xz -= lamp.xz * max(world.y - plane, 0.0) / lamp.y;
        world.y = plane;
      }
      vNormal = mat3(model) * normal;
      vUv = uv;
      vColor = color;
      gl_Position = viewProjection * world;
    }`
  const fragment = `#version 300 es
    precision highp float;
    in vec3 vNormal;
    in vec2 vUv;
    in float vColor;
    uniform sampler2D map;
    uniform vec3 tint;
    uniform vec3 ambient;
    uniform vec3 lampColor;
    uniform vec3 lamp;
    uniform vec3 fillColor;
    uniform vec3 fill;
    uniform float shadow;
    out vec4 colour;
    vec3 toSrgb(vec3 c) {
      return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055,
        step(0.0031308, c));
    }
    void main() {
      if (shadow > 0.0) {
        colour = vec4(0.0, 0.0, 0.0, shadow);
        return;
      }
      vec3 n = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0);
      vec3 albedo = texture(map, vUv).rgb * tint * vColor;
      vec3 light = ambient
        + lampColor * max(dot(n, lamp), 0.0)
        + fillColor * max(dot(n, fill), 0.0);
      colour = vec4(toSrgb(albedo * light / 3.14159265), 1.0);
    }`
  const linked = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader))
    }
    gl.attachShader(linked, shader)
  }
  gl.linkProgram(linked)
  if (!gl.getProgramParameter(linked, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(linked))
  }
  const names = (count, info) =>
    Array.from({ length: count }, (_, index) => info(index).name)
  const attributes = Object.fromEntries(
    names(gl.getProgramParameter(linked, gl.ACTIVE_ATTRIBUTES), (index) =>
      gl.getActiveAttrib(linked, index),
    ).map((name) => [name, gl.getAttribLocation(linked, name)]),
  )
  const uniforms = Object.fromEntries(
    names(gl.getProgramParameter(linked, gl.ACTIVE_UNIFORMS), (index) =>
      gl.getActiveUniform(linked, index),
    ).map((name) => [name, gl.getUniformLocation(linked, name)]),
  )
  return { program: linked, attributes, uniforms }
}

/** A picture into the texture `map`, in sRGB (the GPU turns it linear), mipmapped. */
function upload(gl, anisotropy, map, picture) {
  gl.bindTexture(gl.TEXTURE_2D, map)
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.SRGB8_ALPHA8,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    picture,
  )
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_MIN_FILTER,
    gl.LINEAR_MIPMAP_LINEAR,
  )
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  if (anisotropy) {
    gl.texParameterf(
      gl.TEXTURE_2D,
      anisotropy.TEXTURE_MAX_ANISOTROPY_EXT,
      gl.getParameter(anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT),
    )
  }
  return map
}

/** A light's colour, from sRGB to linear, times its intensity. */
function light(hex, intensity) {
  return [1, 3, 5].map((at) => {
    const value = parseInt(hex.slice(at, at + 2), 16) / 255
    const linear =
      value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
    return linear * intensity
  })
}

function picture(width, height, paint) {
  const painted = document.createElement("canvas")
  painted.width = width
  painted.height = height
  paint(painted.getContext("2d"))
  return painted
}

/** Emerald leather with its grain, for the boards' insides and edges and the spine. */
function leatherPicture() {
  const [width, height] = [COVER.width, COVER.height]
  return picture(width * PICTURE_SCALE, height * PICTURE_SCALE, (ctx) => {
    ctx.scale(PICTURE_SCALE, PICTURE_SCALE)
    ctx.fillStyle = theme.desk.book.cover
    ctx.fillRect(0, 0, width, height)
    leatherGrain(ctx, width, height)
  })
}

/** The leather's grain, specks scattered the same way every time. */
export function leatherGrain(ctx, width, height) {
  let seed = 1837
  const random = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  }
  ctx.fillStyle = "rgba(0, 0, 0, 0.12)"
  for (let speck = 0; speck < 2600; speck++) {
    ctx.fillRect(random() * width, random() * height, 0.8, 0.8)
  }
}

/** The headband's stitches: red silk over a cream core, in stripes across it. */
function stitchesPicture() {
  return picture(128, 16, (ctx) => {
    ctx.fillStyle = "#b8321f"
    ctx.fillRect(0, 0, 128, 16)
    for (let stitch = 0; stitch < 32; stitch++) {
      ctx.fillStyle = stitch % 2 ? "#e0573a" : "#8a2416"
      ctx.fillRect(stitch * 4, 0, 2, 16)
    }
    ctx.fillStyle = "rgba(240, 220, 180, 0.5)"
    ctx.fillRect(0, 0, 128, 3)
  })
}

/** The paper's edges seen from the side: cream with fine lines. */
function edgesPicture() {
  return picture(64, 64, (ctx) => {
    const { book } = theme.desk
    ctx.fillStyle = book.paper
    ctx.fillRect(0, 0, 64, 64)
    ctx.strokeStyle = withAlpha(book.ink, 0.3)
    for (let line = 1; line < PAGE_LINES; line++) {
      const y = (line / PAGE_LINES) * 64
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(64, y)
      ctx.stroke()
    }
  })
}

function deskPicture() {
  return picture(...DESK_PICTURE, (ctx) => drawDesk(ctx, ...DESK_PICTURE))
}
