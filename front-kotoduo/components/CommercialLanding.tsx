'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Factory,
  Gift,
  Layers,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  Palette,
  Phone,
  Printer,
  RotateCcw,
  Scissors,
  Shirt,
  Signpost,
  Sparkles,
  Truck,
  Wrench,
  X,
  Zap,
} from 'lucide-react';

const WHATSAPP_NUMBER = '56996593872';
const WHATSAPP_BASE = `https://wa.me/${WHATSAPP_NUMBER}`;

interface ServicioLinea {
  id: string;
  titulo: string;
  subtitulo: string;
  descripcion: string;
  items: string[];
  icon: React.ComponentType<{ className?: string }>;
  etiqueta: string;
  imagen: string;
}

const SERVICIOS: ServicioLinea[] = [
  {
    id: 'exterior',
    titulo: 'Publicidad Exterior & Estructuras',
    subtitulo: 'Visibilidad 24/7 para locales, ferias y eventos',
    descripcion:
      'Fabricación propia e instalación de soportes de gran formato preparados para resistir el clima del sur de Chile.',
    items: [
      'Letreros luminosos y corpóreos en acrílico o PVC',
      'Toldos publicitarios personalizados para ferias y stands',
      'Pendones roller y gráficas portátiles',
      'Paneles araña y fondos de escenario',
      'Estandartes institucionales y banderines de vela',
    ],
    icon: Signpost,
    etiqueta: 'Exterior & Eventos',
    imagen: '/images/servicio-exterior.jpg',
  },
  {
    id: 'textil',
    titulo: 'Confección Textil & Vestuario',
    subtitulo: 'Tallaje completo y telas técnicas de alto rendimiento',
    descripcion:
      'Diseñamos, cortamos y confeccionamos en nuestro taller prendas duraderas con identidad corporativa o deportiva.',
    items: [
      'Ropa corporativa empresarial y uniformes de trabajo',
      'Polerones de promoción para 4tos medios',
      'Uniformes escolares personalizados',
      'Equipamiento deportivo completo: fútbol, básquetbol, vóleibol, rugby y enduro',
    ],
    icon: Shirt,
    etiqueta: 'Confección Propia',
    imagen: '/images/servicio-textil.jpg',
  },
  {
    id: 'merchandising',
    titulo: 'Merchandising & Regalos Corporativos',
    subtitulo: 'Tu marca presente en el día a día de tus clientes',
    descripcion:
      'Artículos promocionales seleccionados y personalizados con acabados nítidos para fidelización, lanzamientos y eventos.',
    items: [
      'Tazas sublimadas y botellas térmicas grabadas',
      'Mochilas y bolsas reutilizables personalizadas',
      'Lápices corporativos y llaveros',
      'Kits promocionales armados con el logotipo de tu empresa',
    ],
    icon: Gift,
    etiqueta: 'Regalos & Kits',
    imagen: '/images/servicio-merchandising.jpg',
  },
  {
    id: 'imprenta',
    titulo: 'Imprenta, Papelería & Gráfica Interior',
    subtitulo: 'Material impreso y señalética con terminación profesional',
    descripcion:
      'Soluciones gráficas ágiles para comercios, restaurantes, oficinas e industrias que necesitan imagen coherente.',
    items: [
      'Tarjetas de presentación y papelería corporativa',
      'Stickers troquelados y etiquetas adhesivas',
      'Vinilos de corte para vitrinas, muros y vehículos',
      'Calendarios corporativos, cartas físicas y menús digitales',
    ],
    icon: Printer,
    etiqueta: 'Gráfica & Imprenta',
    imagen: '/images/servicio-imprenta.jpg',
  },
];

const TECNOLOGIAS = [
  {
    nombre: 'Serigrafía',
    uso: 'Estampado directo de alta resistencia y colores sólidos, ideal para grandes volúmenes de poleras, bolsas y ropa laboral.',
    icon: Layers,
  },
  {
    nombre: 'Sublimación',
    uso: 'Transferencia full color integrada en la fibra de telas deportivas y tazas, sin relieve ni cuarteo tras los lavados.',
    icon: Sparkles,
  },
  {
    nombre: 'Bordado Computarizado',
    uso: 'Aplicación precisa en relieve de logotipos e insignias sobre polar, chaquetas, camisas, gorros y uniformes.',
    icon: Award,
  },
  {
    nombre: 'Impresión UV',
    uso: 'Impresión directa de secado instantáneo sobre sustratos rígidos, acrílicos, madera, botellas térmicas y regalos.',
    icon: Zap,
  },
  {
    nombre: 'Corte Láser',
    uso: 'Corte y grabado milimétrico en acrílico, MDF, cuero y plásticos para letras corpóreas, trofeos y señalética.',
    icon: Wrench,
  },
  {
    nombre: 'Plotter de Corte',
    uso: 'Trazado limpio de vinilo adhesivo y termotransferible para rotulación de vitrinas, vehículos y dorsales.',
    icon: Scissors,
  },
  {
    nombre: 'Confección Industrial',
    uso: 'Taller de costura equipado con máquinas rectas, overlock y collaretera para producción textil de principio a fin.',
    icon: Factory,
  },
];

const PASOS = [
  {
    numero: '01',
    titulo: 'Asesoría y Cotización',
    desc: 'Conversamos sobre tu objetivo, cantidades, plazos y te recomendamos los materiales y técnicas más convenientes.',
  },
  {
    numero: '02',
    titulo: 'Diseño y Muestra Digital',
    desc: 'Preparamos el montaje visual y verificamos medidas, colores y archivos antes de pasar a producción.',
  },
  {
    numero: '03',
    titulo: 'Producción en Taller Propio',
    desc: 'Fabricamos íntegramente en nuestro taller con control de calidad en cada etapa: corte, gráfica, bordado y terminaciones.',
  },
  {
    numero: '04',
    titulo: 'Entrega o Instalación en Terreno',
    desc: 'Coordinamos retiro en Temuco o Nueva Imperial, instalación de letreros en terreno o despacho seguro a todo Chile.',
  },
];

export default function CommercialLanding() {
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [filtroServicio, setFiltroServicio] = useState<string>('todos');
  const [flippedCards, setFlippedCards] = useState<Record<string, boolean>>({});

  // Estado del cotizador interactivo
  const [nombreEmpresa, setNombreEmpresa] = useState('');
  const [servicioInteres, setServicioInteres] = useState(SERVICIOS[0].titulo);
  const [cantidadEstimada, setCantidadEstimada] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [errorForm, setErrorForm] = useState<string | null>(null);
  const [resumenGenerado, setResumenGenerado] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);

  const toggleFlip = (id: string) => {
    setFlippedCards((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const serviciosVisibles =
    filtroServicio === 'todos'
      ? SERVICIOS
      : SERVICIOS.filter((s) => s.id === filtroServicio);

  const seleccionarServicioYIrACotizar = (tituloServicio: string) => {
    setServicioInteres(tituloServicio);
    const el = document.getElementById('cotizar');
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleCotizar = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorForm(null);
    setCopiado(false);

    if (!nombreEmpresa.trim()) {
      setErrorForm('Ingresa tu nombre o el de tu empresa / institución.');
      return;
    }
    if (!cantidadEstimada.trim()) {
      setErrorForm('Indica una cantidad aproximada para preparar tu presupuesto.');
      return;
    }
    if (!descripcion.trim()) {
      setErrorForm('Cuéntanos brevemente qué necesitas fabricar o personalizar.');
      return;
    }

    const mensaje = [
      'Hola Kotoduo, solicito cotización desde la web:',
      `• Nombre / Empresa: ${nombreEmpresa.trim()}`,
      `• Servicio de interés: ${servicioInteres}`,
      `• Cantidad estimada: ${cantidadEstimada.trim()}`,
      `• Detalle del proyecto: ${descripcion.trim()}`,
    ].join('\n');

    setResumenGenerado(mensaje);
    const waUrl = `${WHATSAPP_BASE}?text=${encodeURIComponent(mensaje)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  const handleCopiarResumen = async () => {
    if (!resumenGenerado) return;
    try {
      await navigator.clipboard.writeText(resumenGenerado);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 3000);
    } catch {
      setCopiado(false);
    }
  };

  const mailtoUrl = resumenGenerado
    ? `mailto:ventas@kotoduo.cl?subject=${encodeURIComponent(
        `Cotización Web - ${nombreEmpresa || servicioInteres}`
      )}&body=${encodeURIComponent(resumenGenerado)}`
    : 'mailto:ventas@kotoduo.cl?subject=Solicitud%20de%20Cotizaci%C3%B3n%20Kotoduo';

  const whatsappDirecto = `${WHATSAPP_BASE}?text=${encodeURIComponent(
    'Hola Kotoduo, me gustaría cotizar un proyecto publicitario o de confección.'
  )}`;

  return (
    <div className="min-h-screen bg-white text-[#0F172A] flex flex-col">
      {/* 1. NAVBAR FIJO */}
      <header className="sticky top-0 z-50 bg-[#0F172A]/95 backdrop-blur border-b border-slate-800 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <a href="#inicio" className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-[#1E3A8A] border border-blue-400/30 flex items-center justify-center">
              <Palette className="w-5 h-5 text-white" />
            </div>
            <div className="leading-tight">
              <span className="font-extrabold tracking-wider text-base sm:text-lg block">
                KOTODUO
              </span>
              <span className="text-[10px] text-slate-300 tracking-wide hidden sm:block">
                Publicidad Integral &amp; Confecciones
              </span>
            </div>
          </a>

          <nav
            className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-200"
            aria-label="Secciones de la página"
          >
            <a href="#servicios" className="hover:text-white transition-colors">
              Servicios
            </a>
            <a href="#tecnologias" className="hover:text-white transition-colors">
              Tecnologías
            </a>
            <a href="#proceso" className="hover:text-white transition-colors">
              Cómo trabajamos
            </a>
            <a href="#cotizar" className="hover:text-white transition-colors">
              Cotizar
            </a>
          </nav>

          <div className="hidden md:flex items-center gap-3 shrink-0">
            <Link
              href="/"
              className="text-xs font-medium text-slate-300 hover:text-white px-2.5 py-1.5 rounded-lg border border-slate-700 hover:border-slate-500 transition-colors"
            >
              Acceso Taller
            </Link>
            <a
              href={whatsappDirecto}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#059669] hover:bg-emerald-700 text-white text-sm font-bold transition-colors shadow-sm"
            >
              <MessageCircle className="w-4 h-4" />
              Cotizar por WhatsApp
            </a>
          </div>

          <button
            type="button"
            onClick={() => setMenuAbierto((v) => !v)}
            className="lg:hidden p-2 rounded-lg bg-slate-800 text-slate-200 hover:text-white"
            aria-label="Abrir menú de navegación"
          >
            {menuAbierto ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {menuAbierto && (
          <div className="lg:hidden border-t border-slate-800 bg-[#0F172A] px-4 py-4 space-y-3">
            <div className="flex flex-col gap-2 text-sm font-medium">
              <a
                href="#servicios"
                onClick={() => setMenuAbierto(false)}
                className="py-2 px-3 rounded-lg hover:bg-slate-800"
              >
                Servicios
              </a>
              <a
                href="#tecnologias"
                onClick={() => setMenuAbierto(false)}
                className="py-2 px-3 rounded-lg hover:bg-slate-800"
              >
                Tecnologías
              </a>
              <a
                href="#proceso"
                onClick={() => setMenuAbierto(false)}
                className="py-2 px-3 rounded-lg hover:bg-slate-800"
              >
                Cómo trabajamos
              </a>
              <a
                href="#cotizar"
                onClick={() => setMenuAbierto(false)}
                className="py-2 px-3 rounded-lg hover:bg-slate-800"
              >
                Cotizar
              </a>
            </div>
            <div className="pt-2 border-t border-slate-800 flex flex-col gap-2">
              <a
                href={whatsappDirecto}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 px-4 rounded-xl bg-[#059669] text-white text-sm font-bold text-center inline-flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4" />
                Cotizar por WhatsApp
              </a>
              <Link
                href="/"
                className="w-full py-2 px-4 rounded-xl border border-slate-700 text-slate-300 text-xs font-medium text-center"
              >
                Acceso Taller
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* 2. HERO DE ALTO IMPACTO CON FOTOGRAFÍA REAL DE TALLER */}
        <section
          id="inicio"
          className="relative bg-slate-950 text-white overflow-hidden"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/hero-taller.jpg"
            alt="Equipo técnico de Kotoduo trabajando en taller de producción gráfica y confección textil"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-slate-950/95 via-slate-900/85 to-slate-900/60"
          />

          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-24">
            <div className="max-w-3xl space-y-6">
              <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full backdrop-blur-md bg-white/10 border border-white/20 text-xs sm:text-sm font-semibold text-orange-300">
                <Award className="w-4 h-4 text-[#EA580C]" />
                Más de 20 años potenciando marcas en el sur de Chile
              </span>

              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight text-white drop-shadow-sm">
                Transformamos tus ideas en publicidad visible, textil y gráfica de alto
                impacto
              </h1>

              <p className="text-base sm:text-lg text-slate-200 leading-relaxed max-w-2xl">
                En <strong>Kotoduo</strong> nos encargamos del diseño, fabricación propia
                e instalación de letreros, vestuario corporativo y deportivo,
                merchandising y material impreso para empresas, colegios, clubes y eventos
                desde Temuco y Nueva Imperial hacia todo Chile.
              </p>

              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <a
                  href="#cotizar"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#C2410C] hover:bg-[#EA580C] text-white font-bold text-base transition-colors shadow-lg"
                >
                  Solicitar Cotización Rápida
                  <ArrowRight className="w-5 h-5" />
                </a>
                <a
                  href="#servicios"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl backdrop-blur-md bg-white/10 hover:bg-white/20 border border-white/25 text-white font-semibold text-base transition-colors"
                >
                  Explorar Servicios
                </a>
              </div>
            </div>

            {/* Barra de métricas de confianza con efecto vidrio esmerilado */}
            <div className="mt-12 pt-8 border-t border-white/15 grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
              <div className="rounded-xl p-4 backdrop-blur-md bg-white/10 border border-white/15">
                <p className="text-xl sm:text-2xl font-extrabold text-white">
                  +20 años
                </p>
                <p className="text-xs sm:text-sm text-slate-200 mt-0.5">
                  de experiencia en publicidad y confecciones
                </p>
              </div>
              <div className="rounded-xl p-4 backdrop-blur-md bg-white/10 border border-white/15">
                <p className="text-xl sm:text-2xl font-extrabold text-white">
                  100% propio
                </p>
                <p className="text-xs sm:text-sm text-slate-200 mt-0.5">
                  Producción directa en taller equipado
                </p>
              </div>
              <div className="rounded-xl p-4 backdrop-blur-md bg-white/10 border border-white/15">
                <p className="text-xl sm:text-2xl font-extrabold text-white">
                  Integral
                </p>
                <p className="text-xs sm:text-sm text-slate-200 mt-0.5">
                  Desde el diseño hasta la instalación final
                </p>
              </div>
              <div className="rounded-xl p-4 backdrop-blur-md bg-white/10 border border-white/15">
                <p className="text-xl sm:text-2xl font-extrabold text-white flex items-center gap-1.5">
                  <Truck className="w-5 h-5 text-orange-300" />
                  Todo Chile
                </p>
                <p className="text-xs sm:text-sm text-slate-200 mt-0.5">
                  Temuco, Nueva Imperial y envíos nacionales
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 3. 4 LÍNEAS DE SERVICIOS PUBLICITARIOS (TARJETAS FLIP 3D) */}
        <section id="servicios" className="py-16 sm:py-20 bg-[#F8FAFC]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="max-w-2xl space-y-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[#C2410C]">
                  Soluciones Publicitarias
                </span>
                <h2 className="text-2xl sm:text-4xl font-extrabold text-[#0F172A]">
                  Todo lo que tu marca necesita en un solo taller
                </h2>
                <p className="text-slate-600 text-sm sm:text-base">
                  Haz clic en cualquiera de nuestras 4 líneas productivas para ver el
                  detalle de productos y solicitar tu presupuesto.
                </p>
              </div>

              {/* Pestañas interactivas de filtro */}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setFiltroServicio('todos')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                    filtroServicio === 'todos'
                      ? 'bg-[#0F172A] text-white'
                      : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  Todas las líneas (4)
                </button>
                {SERVICIOS.map((srv) => (
                  <button
                    key={srv.id}
                    type="button"
                    onClick={() => setFiltroServicio(srv.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                      filtroServicio === srv.id
                        ? 'bg-[#1E3A8A] text-white'
                        : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {srv.etiqueta}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {serviciosVisibles.map((srv) => {
                const Icon = srv.icon;
                const volteada = Boolean(flippedCards[srv.id]);

                return (
                  <div
                    key={srv.id}
                    role="button"
                    tabIndex={0}
                    aria-pressed={volteada}
                    aria-label={`${srv.titulo}. Haz clic para ver detalles`}
                    onClick={() => toggleFlip(srv.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        toggleFlip(srv.id);
                      }
                    }}
                    className="perspective-1000 h-[420px] cursor-pointer group focus:outline-none"
                  >
                    <div
                      className={`relative w-full h-full transition-transform duration-700 preserve-3d ${
                        volteada ? 'rotate-y-180' : ''
                      }`}
                    >
                      {/* CARA FRONTAL */}
                      <article className="absolute inset-0 backface-hidden rounded-2xl overflow-hidden shadow-md border border-slate-200 bg-slate-900">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={srv.imagen}
                          alt={srv.titulo}
                          className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                        />
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-900/50 to-transparent"
                        />

                        <div className="relative z-10 h-full p-6 flex flex-col justify-between text-white">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full backdrop-blur-md bg-slate-950/65 border border-white/20 text-xs font-bold text-white">
                              <Icon className="w-3.5 h-3.5 text-orange-400" />
                              {srv.etiqueta}
                            </span>
                          </div>

                          <div className="space-y-2">
                            <h3 className="text-2xl font-extrabold tracking-tight text-white">
                              {srv.titulo}
                            </h3>
                            <p className="text-sm text-slate-200 leading-snug">
                              {srv.subtitulo}
                            </p>
                            <p className="pt-2 inline-flex items-center gap-1.5 text-xs font-bold text-orange-300">
                              <span>Haz clic para ver detalles ↻</span>
                            </p>
                          </div>
                        </div>
                      </article>

                      {/* CARA TRASERA */}
                      <article className="absolute inset-0 backface-hidden rotate-y-180 rounded-2xl bg-white border border-slate-200 shadow-lg p-6 flex flex-col justify-between">
                        <div className="space-y-3 overflow-y-auto pr-1">
                          <div className="flex items-start justify-between gap-2">
                            <span className="px-2.5 py-1 rounded-full bg-blue-50 text-[#1E3A8A] text-[11px] font-bold">
                              {srv.etiqueta}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleFlip(srv.id);
                              }}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-[#0F172A] px-2 py-1 rounded-lg hover:bg-slate-100 transition-colors"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              ↺ Volver
                            </button>
                          </div>

                          <div>
                            <h3 className="text-xl font-extrabold text-[#0F172A]">
                              {srv.titulo}
                            </h3>
                            <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                              {srv.descripcion}
                            </p>
                          </div>

                          <ul className="space-y-1.5 pt-1">
                            {srv.items.map((item) => (
                              <li
                                key={item}
                                className="flex items-start gap-2 text-xs sm:text-sm text-slate-700"
                              >
                                <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            seleccionarServicioYIrACotizar(srv.titulo);
                          }}
                          className="mt-4 w-full py-3 px-4 rounded-xl bg-[#1E3A8A] hover:bg-blue-900 text-white font-bold text-sm transition-colors flex items-center justify-center gap-2 shrink-0"
                        >
                          <span>Cotizar {srv.etiqueta} →</span>
                        </button>
                      </article>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 4. CAPACIDADES TÉCNICAS DEL TALLER (7 TECNOLOGÍAS) */}
        <section id="tecnologias" className="py-16 sm:py-20 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
            <div className="max-w-2xl space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#1E3A8A]">
                Maquinaria y Capacidad Propia
              </span>
              <h2 className="text-2xl sm:text-4xl font-extrabold text-[#0F172A]">
                7 tecnologías de producción en nuestro propio taller
              </h2>
              <p className="text-slate-600 text-sm sm:text-base">
                Sin intermediarios: controlamos tiempos de entrega, fidelidad de color y
                terminaciones desde la primera muestra hasta la entrega final.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {TECNOLOGIAS.map((tec) => {
                const Icon = tec.icon;
                return (
                  <div
                    key={tec.nombre}
                    className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-5 space-y-3 hover:border-[#1E3A8A]/40 transition-colors"
                  >
                    <div className="w-10 h-10 rounded-xl bg-[#0F172A] text-white flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="font-extrabold text-base text-[#0F172A]">
                      {tec.nombre}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {tec.uso}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 5. PROCESO DE TRABAJO EN 4 PASOS */}
        <section id="proceso" className="py-16 sm:py-20 bg-[#0F172A] text-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
            <div className="max-w-2xl space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-orange-400">
                Flujo Claro y Predecible
              </span>
              <h2 className="text-2xl sm:text-4xl font-extrabold">
                Cómo trabajamos tu pedido en 4 pasos
              </h2>
              <p className="text-slate-300 text-sm sm:text-base">
                Acompañamos cada proyecto con validación previa del diseño para asegurar un
                resultado exacto a lo que aprobaste.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {PASOS.map((paso) => (
                <div
                  key={paso.numero}
                  className="rounded-2xl bg-slate-800/70 border border-slate-700 p-6 space-y-3"
                >
                  <span className="inline-block font-mono text-2xl font-black text-[#EA580C]">
                    {paso.numero}
                  </span>
                  <h3 className="text-lg font-bold text-white">{paso.titulo}</h3>
                  <p className="text-sm text-slate-300 leading-relaxed">{paso.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 6. COTIZADOR RÁPIDO INTERACTIVO */}
        <section id="cotizar" className="py-16 sm:py-20 bg-[#F8FAFC]">
          <div className="max-w-5xl mx-auto px-4 sm:px-6">
            <div className="bg-white rounded-3xl border border-slate-200 shadow-lg overflow-hidden grid grid-cols-1 lg:grid-cols-12">
              {/* Info Lateral */}
              <div className="lg:col-span-5 bg-[#1E3A8A] text-white p-7 sm:p-9 flex flex-col justify-between gap-8">
                <div className="space-y-4">
                  <span className="inline-block px-3 py-1 rounded-full bg-white/15 text-xs font-bold text-orange-200">
                    Respuesta directa con ventas
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-extrabold leading-tight">
                    Cotiza tu proyecto en menos de 1 minuto
                  </h2>
                  <p className="text-sm text-blue-100 leading-relaxed">
                    Completa estos datos y generaremos tu solicitud lista para enviar por
                    WhatsApp o correo directo a nuestro equipo en Temuco.
                  </p>
                </div>

                <div className="space-y-3 text-sm text-blue-100 pt-4 border-t border-white/15">
                  <p className="flex items-center gap-2.5">
                    <Phone className="w-4 h-4 text-orange-300 shrink-0" />
                    <span>+56 9 9659 3872</span>
                  </p>
                  <p className="flex items-center gap-2.5">
                    <Mail className="w-4 h-4 text-orange-300 shrink-0" />
                    <span>ventas@kotoduo.cl</span>
                  </p>
                  <p className="flex items-start gap-2.5">
                    <MapPin className="w-4 h-4 text-orange-300 shrink-0 mt-0.5" />
                    <span>Andrés Bello #1042, Temuco · Nueva Imperial · Todo Chile</span>
                  </p>
                </div>
              </div>

              {/* Formulario */}
              <div className="lg:col-span-7 p-7 sm:p-9 space-y-5">
                <form onSubmit={handleCotizar} className="space-y-4" noValidate>
                  {errorForm && (
                    <p
                      role="alert"
                      className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-[#DC2626]"
                    >
                      {errorForm}
                    </p>
                  )}

                  <div>
                    <label
                      htmlFor="cot-nombre"
                      className="block text-xs font-bold uppercase tracking-wide text-slate-700 mb-1.5"
                    >
                      Nombre / Empresa *
                    </label>
                    <input
                      id="cot-nombre"
                      type="text"
                      value={nombreEmpresa}
                      onChange={(e) => setNombreEmpresa(e.target.value)}
                      placeholder="Ej: María González / Constructora Sur"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-[#1E3A8A] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="cot-servicio"
                        className="block text-xs font-bold uppercase tracking-wide text-slate-700 mb-1.5"
                      >
                        Servicio de interés *
                      </label>
                      <select
                        id="cot-servicio"
                        value={servicioInteres}
                        onChange={(e) => setServicioInteres(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:border-[#1E3A8A] focus:outline-none"
                      >
                        {SERVICIOS.map((s) => (
                          <option key={s.id} value={s.titulo}>
                            {s.titulo}
                          </option>
                        ))}
                        <option value="Proyecto Integral / Varios Servicios">
                          Proyecto Integral / Varios Servicios
                        </option>
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="cot-cantidad"
                        className="block text-xs font-bold uppercase tracking-wide text-slate-700 mb-1.5"
                      >
                        Cantidad estimada *
                      </label>
                      <input
                        id="cot-cantidad"
                        type="text"
                        value={cantidadEstimada}
                        onChange={(e) => setCantidadEstimada(e.target.value)}
                        placeholder="Ej: 40 polerones / 2 letreros"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-[#1E3A8A] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="cot-desc"
                      className="block text-xs font-bold uppercase tracking-wide text-slate-700 mb-1.5"
                    >
                      Descripción breve del proyecto *
                    </label>
                    <textarea
                      id="cot-desc"
                      rows={3}
                      value={descripcion}
                      onChange={(e) => setDescripcion(e.target.value)}
                      placeholder="Medidas aproximadas, colores, fecha ideal de entrega o si requiere despacho..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-[#1E3A8A] focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full min-h-[52px] py-3.5 px-5 rounded-xl bg-[#059669] hover:bg-emerald-700 text-white font-extrabold text-sm sm:text-base transition-colors flex items-center justify-center gap-2 shadow-sm"
                  >
                    <MessageCircle className="w-5 h-5" />
                    Enviar Cotización por WhatsApp
                  </button>
                </form>

                {resumenGenerado && (
                  <div className="p-4 rounded-2xl bg-emerald-50 border border-[#059669] space-y-3">
                    <div className="flex items-center gap-2 text-emerald-900 font-bold text-sm">
                      <CheckCircle2 className="w-5 h-5 text-[#059669] shrink-0" />
                      <span>¡Resumen listo! Si no se abrió WhatsApp, usa estos accesos:</span>
                    </div>
                    <pre className="text-xs font-mono bg-white border border-emerald-200 rounded-xl p-3 whitespace-pre-wrap text-slate-700">
                      {resumenGenerado}
                    </pre>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={handleCopiarResumen}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-semibold"
                      >
                        {copiado ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ¡Resumen copiado!
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            Copiar resumen
                          </>
                        )}
                      </button>

                      <a
                        href={mailtoUrl}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1E3A8A] hover:bg-blue-900 text-white text-xs font-semibold"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        Enviar a ventas@kotoduo.cl
                      </a>

                      <a
                        href={`${WHATSAPP_BASE}?text=${encodeURIComponent(resumenGenerado)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#059669] hover:bg-emerald-700 text-white text-xs font-semibold"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        Abrir WhatsApp
                      </a>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* 7. FOOTER COMERCIAL COMPLETO */}
      <footer className="bg-[#0F172A] text-slate-300 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-white">
              <Palette className="w-5 h-5 text-[#EA580C]" />
              <span className="font-extrabold tracking-wider text-lg">KOTODUO</span>
            </div>
            <p className="text-sm text-slate-400 leading-relaxed">
              Productora Publicitaria Integral &amp; Confecciones. Más de 20 años
              diseñando, fabricando e instalando soluciones visuales desde La Araucanía
              para todo Chile.
            </p>
          </div>

          <div className="space-y-2.5 text-sm">
            <h3 className="font-bold text-white uppercase text-xs tracking-wider">
              Contacto y Ubicación
            </h3>
            <p className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-[#EA580C] shrink-0 mt-0.5" />
              <span>Andrés Bello #1042, Temuco, Región de La Araucanía</span>
            </p>
            <p className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-[#EA580C] shrink-0" />
              <a
                href={whatsappDirecto}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white"
              >
                +56 9 9659 3872
              </a>
            </p>
            <p className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#EA580C] shrink-0" />
              <a href="mailto:ventas@kotoduo.cl" className="hover:text-white">
                ventas@kotoduo.cl
              </a>
            </p>
          </div>

          <div className="space-y-2.5 text-sm">
            <h3 className="font-bold text-white uppercase text-xs tracking-wider">
              Horario de Atención
            </h3>
            <p className="flex items-start gap-2">
              <Clock className="w-4 h-4 text-[#EA580C] shrink-0 mt-0.5" />
              <span>
                Lunes 8:30 a 18:00 hrs · Martes a Viernes 8:30 a 19:00 hrs
              </span>
            </p>
            <p className="text-xs text-slate-400 pt-1">
              Presencia en Temuco y Nueva Imperial · Despachos a todo Chile.
            </p>
          </div>
        </div>

        <div className="border-t border-slate-800/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400">
            <p>© {new Date().getFullYear()} Kotoduo · Productora Publicitaria Integral &amp; Confecciones</p>
            <Link
              href="/"
              className="text-slate-400 hover:text-white transition-colors underline underline-offset-4"
            >
              Acceso Taller
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
