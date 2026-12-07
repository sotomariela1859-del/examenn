const { createApp } = Vue;

createApp({
    data() {
        return {
            db: null,
            alumnos: [],
            nuevo: {
                nombre: ""
            },
            buscar: "",
            mensaje: "",
            alumnoqr: null,
            html5QrCode: null,
            escaneando: false
        };
    },
    computed: {
        alumnosfiltrados() {
            const termino = this.buscar.trim().toLowerCase();
            if (!termino) return this.alumnos;
            return this.alumnos.filter(a =>
                (a.nombre || "").toLowerCase().includes(termino)
            );
        }
    },
    mounted() {
        this.db = firebase.firestore();
        this.escucharAlumnos();
    },
    methods: {
        escucharAlumnos() {
            this.db.collection("alumnos")
                .orderBy("creadoEn", "asc")
                .onSnapshot((snapshot) => {
                    this.alumnos = snapshot.docs.map(doc => ({
                        id: doc.id,
                        ...doc.data()
                    }));
                }, (error) => {
                    console.error("Error al leer alumnos:", error);
                    this.mensaje = "Error al cargar la lista de alumnos.";
                });
        },

        async agregaralumno() {
            const nombreLimpio = this.nuevo.nombre.trim();
            if (!nombreLimpio) {
                this.mensaje = "Escribe el nombre del alumno.";
                return;
            }

            try {
                await this.db.collection("alumnos").add({
                    nombre: nombreLimpio,
                    atendido: false,
                    creadoEn: firebase.firestore.FieldValue.serverTimestamp()
                });
                this.nuevo.nombre = "";
                this.mensaje = `Alumno "${nombreLimpio}" registrado.`;
            } catch (error) {
                console.error("Error al agregar alumno:", error);
                this.mensaje = "No se pudo registrar el alumno.";
            }
        },

        async marcaratendido(alumno) {
            if (!alumno || !alumno.id) return;

            try {
                await this.db.collection("alumnos").doc(alumno.id).update({
                    atendido: true,
                    atendidoEn: firebase.firestore.FieldValue.serverTimestamp()
                });
                this.mensaje = `${alumno.nombre} marcado como atendido.`;
            } catch (error) {
                console.error("Error al actualizar estado:", error);
                this.mensaje = "Error al marcar como atendido.";
            }
        },

        generarqr(alumno) {
            this.alumnoqr = alumno;

            this.$nextTick(() => {
                const contenedor = document.getElementById("codigoQR");
                if (!contenedor) return;
                contenedor.innerHTML = "";

                new QRCode(contenedor, {
                    text: alumno.id,
                    width: 180,
                    height: 180
                });
            });
        },

        async iniciarscanner() {
            if (this.escaneando) return;

            this.mensaje = "";
            this.html5QrCode = new Html5Qrcode("reader");

            try {
                await this.html5QrCode.start(
                    { facingMode: "environment" },
                    { fps: 10, qrbox: { width: 220, height: 220 } },
                    async (decodedText) => {
                        const idEscaneado = decodedText.trim();
                        const alumnoEncontrado = this.alumnos.find(a => a.id === idEscaneado);

                        if (alumnoEncontrado) {
                            await this.marcaratendido(alumnoEncontrado);
                            this.mensaje = `QR escaneado: ${alumnoEncontrado.nombre} atendido.`;
                        } else {
                            this.mensaje = `Código QR no reconocido (${idEscaneado}).`;
                        }
                    },
                    () => {}
                );
                this.escaneando = true;
            } catch (error) {
                console.error("Error al iniciar cámara:", error);
                this.mensaje = "No se pudo activar la cámara. Revisa los permisos.";
            }
        },

        async detenerscanner() {
            if (!this.html5QrCode || !this.escaneando) return;

            try {
                await this.html5QrCode.stop();
                await this.html5QrCode.clear();
                this.escaneando = false;
                this.mensaje = "Cámara detenida.";
            } catch (error) {
                console.error("Error al detener cámara:", error);
            }
        }
    }
}).mount("#app");
