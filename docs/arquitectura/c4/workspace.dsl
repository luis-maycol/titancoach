/*
 * Modelo C4 de TitanCoach (Structurizr DSL). Fuente de los diagramas de docs/arquitectura/c4/.
 * Se puede abrir en https://structurizr.com/dsl o con Structurizr Lite.
 */
workspace "TitanCoach" "Sistema libre de TITÁN GYM FITNESS (Satipo) desplegado 100 % en Cloudflare." {

    model {
        visitante = person "Visitante" "Persona que conoce el gimnasio desde la portada, sin iniciar sesión."
        socio = person "Socio" "Miembro del gimnasio; entra con su DNI y PIN desde el celular."
        recepcion = person "Recepcionista" "Marca entradas y salidas por DNI y registra socios."
        entrenador = person "Entrenador" "Crea y asigna rutinas y registra medidas."
        admin = person "Administrador" "Dueño del gimnasio: reportes, configuración y personal."

        turnstile = softwareSystem "Cloudflare Turnstile" "Verificación contra robots en el ingreso." "Externo"
        workersAi = softwareSystem "Cloudflare Workers AI" "Modelos Llama 3.3 70B y Llama 3.1 8B." "Externo"
        maps = softwareSystem "Google Maps" "Mapa de la dirección del gimnasio." "Externo"
        whatsapp = softwareSystem "WhatsApp" "Chat de inscripción y consultas (wa.me)." "Externo"

        titancoach = softwareSystem "TitanCoach" "Aforo en vivo, entradas por DNI, rutinas, progreso, reportes y asistentes de IA." {
            portada = container "Portada pública" "Aforo en vivo, horario, mapa, WhatsApp y Tito (tito.js, carga diferida)." "HTML, CSS y JavaScript estáticos" "Web"
            spa = container "Aplicación web" "Pantallas del socio, recepción, entrenador y administrador; móvil primero." "React 19, Vite, Tailwind" "Web"
            api = container "API" "Reglas de negocio, sesión, roles y validación; sirve también los archivos estáticos." "Cloudflare Worker, Hono, TypeScript" {
                cabeceras = component "Cabeceras de seguridad" "CSP, HSTS, X-Frame-Options en cada respuesta." "Middleware Hono"
                sesion = component "Sesión" "Cookie HttpOnly y Secure; busca la sesión vigente en D1." "Middleware Hono"
                roles = component "Control de roles" "Deja pasar solo a los roles de cada ruta." "Middleware Hono"
                validacion = component "Validación" "Valida cuerpos y parámetros." "Zod 4"
                auth = component "Autenticación" "Turnstile, PBKDF2, bloqueo tras 5 fallos, cambio de clave." "Ruta /auth"
                aforo = component "Aforo y visitas" "Entradas y salidas por DNI con control de aforo; aforo por hora." "Rutas /aforo, /visitas"
                rutinas = component "Rutinas y ejercicios" "Biblioteca, rutinas por día, asignación y rutina de hoy." "Rutas /rutinas, /ejercicios, /mi"
                progreso = component "Socios y progreso" "Alta de socios, mediciones, peso e IMC." "Rutas /socios, /mi/progreso"
                reportes = component "Reportes" "Afluencia por día y hora; exportación CSV." "Ruta /reportes"
                config = component "Configuración y personal" "Aforo máximo, horario y cuentas del personal." "Rutas /config, /personal"
                iaPersonal = component "Asistente IA del personal" "Borrador de rutina y resumen semanal con cupo diario." "Ruta /ia"
                tito = component "Asistente de la portada (Tito)" "Preguntas libres de visitantes con cupo por huella anónima." "Ruta /asistente"
                reglas = component "Reglas compartidas" "Niveles de aforo, horario de Lima, IMC, cupos." "src/shared"
                cache = component "Caché del aforo" "Guarda /api/aforo 10 s en el borde y la renueva." "Cache API"
                clienteIa = component "Cliente de IA" "IA real, simulada o de prueba; espera máxima 20 s." "Interfaz Ia"
            }
            tarea = container "Tarea programada" "Cierra visitas al terminar el horario y purga registros." "Cron Trigger */30 + scheduled()"
            d1 = container "Base de datos" "15 tablas: usuarios, visitas, rutinas, mediciones, sesiones y cupos de IA." "Cloudflare D1 (SQLite)" "Base de datos"
            r2 = container "Almacén de imágenes" "Imágenes de los ejercicios." "Cloudflare R2" "Base de datos"
        }

        # Contexto
        visitante -> portada "Consulta aforo y horario; pregunta a Tito" "HTTPS"
        socio -> spa "Ve su rutina del día y su progreso" "HTTPS"
        recepcion -> spa "Marca entradas y salidas por DNI" "HTTPS"
        entrenador -> spa "Crea y asigna rutinas; registra medidas" "HTTPS"
        admin -> spa "Revisa reportes y configura el gimnasio" "HTTPS"

        # Contenedores
        portada -> api "Lee el aforo; envía preguntas a Tito" "JSON/HTTPS"
        spa -> api "Llama a la API con la cookie de sesión" "JSON/HTTPS"
        spa -> turnstile "Muestra el widget" "JavaScript"
        portada -> maps "Inserta el mapa" "iframe"
        portada -> whatsapp "Enlaza el chat de inscripción" "wa.me"
        api -> d1 "Lee y escribe" "SQL, binding D1"
        api -> r2 "Guarda y sirve imágenes" "binding R2"
        api -> turnstile "Valida el token del ingreso" "HTTPS siteverify"
        api -> workersAi "Pide borradores, resúmenes y respuestas" "binding AI"
        tarea -> d1 "Cierra visitas y purga registros" "SQL"

        # Componentes
        portada -> cabeceras "Envía peticiones" "JSON/HTTPS"
        spa -> cabeceras "Envía peticiones" "JSON/HTTPS"
        cabeceras -> sesion "Continúa"
        sesion -> roles "Continúa"
        roles -> validacion "Continúa"
        validacion -> auth "Entrega la petición validada"
        validacion -> aforo "Entrega la petición validada"
        validacion -> rutinas "Entrega la petición validada"
        validacion -> progreso "Entrega la petición validada"
        validacion -> reportes "Entrega la petición validada"
        validacion -> config "Entrega la petición validada"
        validacion -> iaPersonal "Entrega la petición validada"
        validacion -> tito "Entrega la petición validada"
        sesion -> d1 "Busca la sesión" "SQL"
        auth -> turnstile "Valida el token" "HTTPS"
        aforo -> cache "Guarda y renueva el aforo"
        aforo -> reglas "Aplica niveles y horario"
        progreso -> reglas "Calcula el IMC"
        rutinas -> r2 "Imágenes de ejercicios" "binding R2"
        iaPersonal -> clienteIa "Pide JSON o texto"
        tito -> clienteIa "Pide texto"
        clienteIa -> workersAi "Ejecuta el modelo" "binding AI"
        auth -> d1 "Lee y escribe" "SQL"
        aforo -> d1 "Lee y escribe" "SQL"
        rutinas -> d1 "Lee y escribe" "SQL"
        progreso -> d1 "Lee y escribe" "SQL"
        reportes -> d1 "Lee" "SQL"
        config -> d1 "Lee y escribe" "SQL"
        iaPersonal -> d1 "Cupo diario" "SQL"
        tito -> d1 "Cupo por huella" "SQL"
    }

    views {
        systemContext titancoach "C1-Contexto" {
            include *
            autoLayout tb
        }
        container titancoach "C2-Contenedores" {
            include *
            autoLayout lr
        }
        component api "C3-Componentes-API" {
            include *
            autoLayout lr
        }
        styles {
            element "Person" {
                shape Person
                background #08427B
                color #ffffff
            }
            element "Software System" {
                background #1168BD
                color #ffffff
            }
            element "Externo" {
                background #8C8C8C
                color #ffffff
            }
            element "Container" {
                background #438DD5
                color #ffffff
            }
            element "Base de datos" {
                shape Cylinder
            }
            element "Web" {
                shape WebBrowser
            }
            element "Component" {
                background #85BBF0
                color #000000
            }
        }
    }
}
