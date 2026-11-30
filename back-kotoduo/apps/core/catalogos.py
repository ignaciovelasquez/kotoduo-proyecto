"""Catálogos base (idempotentes): roles, áreas, plantillas, insumos y consumos."""
from decimal import Decimal

from apps.accounts.models import Area, AreaNombre, Rol, RolNombre
from apps.insumos.models import ConsumoInsumo, Insumo
from apps.ordenes.models import PlantillaEtapa, PlantillaProducto

# (codigo, nombre, descripcion, [(area, minutos estándar), ...])
PLANTILLAS = [
    ("CONFECCION", "Confección Deportiva",
     "Camisetas, shorts y buzos técnicos en tela DryFit.",
     [("CORTE", 60), ("SUBLIMACION", 90), ("BORDADO", 45), ("CONFECCION", 120), ("EMPAQUE", 30)]),
    ("BORDADO", "Bordado Industrial",
     "Ropa corporativa y uniformes de faena con logo bordado.",
     [("CORTE", 45), ("BORDADO", 90), ("CONFECCION", 60), ("EMPAQUE", 30)]),
    ("ESTAMPADO", "Estampado / Sublimación",
     "Textiles promocionales full color por transferencia.",
     [("CORTE", 30), ("SUBLIMACION", 60), ("EMPAQUE", 20)]),
    ("LETREROS", "Letreros Gran Formato",
     "Lienzos PVC, pendones y señalética exterior.",
     [("CORTE", 40), ("LETREROS", 120), ("EMPAQUE", 30)]),
]

# (nombre, unidad, stock, [(plantilla_codigo, area, consumo_por_unidad), ...])
INSUMOS = [
    ("Tinta Cyan Sublimación", "L", "3.00",
     [("CONFECCION", "SUBLIMACION", "0.05"), ("ESTAMPADO", "SUBLIMACION", "0.04"),
      ("LETREROS", "LETREROS", "0.15")]),
    ("Tela DryFit Blanca", "m", "45.00",
     [("CONFECCION", "CORTE", "1.4"), ("ESTAMPADO", "CORTE", "1.1")]),
    ("Hilo Bordado Negro", "m", "1200.00",
     [("BORDADO", "BORDADO", "35"), ("CONFECCION", "BORDADO", "12")]),
    ("Lona PVC Frontlight", "m²", "20.00",
     [("LETREROS", "CORTE", "2.5")]),
]


def crear_catalogos() -> None:
    for nombre in RolNombre.values:
        Rol.objects.get_or_create(nombre=nombre)
    areas = {n: Area.objects.get_or_create(nombre=n)[0] for n in AreaNombre.values}

    plantillas = {}
    for codigo, nombre, desc, etapas in PLANTILLAS:
        p, _ = PlantillaProducto.objects.get_or_create(
            codigo=codigo, defaults={"nombre": nombre, "descripcion": desc}
        )
        plantillas[codigo] = p
        if not p.etapas.exists():
            PlantillaEtapa.objects.bulk_create([
                PlantillaEtapa(plantilla=p, area=areas[a], secuencia=i, tiempo_estandar_min=m)
                for i, (a, m) in enumerate(etapas, start=1)
            ])

    for nombre, unidad, stock, consumos in INSUMOS:
        insumo, _ = Insumo.objects.get_or_create(
            nombre=nombre, defaults={"unidad": unidad, "stock_actual": Decimal(stock)}
        )
        for pcodigo, area, cantidad in consumos:
            ConsumoInsumo.objects.get_or_create(
                insumo=insumo, plantilla=plantillas[pcodigo], area=areas[area],
                defaults={"cantidad_por_unidad": Decimal(cantidad)},
            )
