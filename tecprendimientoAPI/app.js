const express = require("express");
const path = require("path");
const router = require("./src/router/router.js");
const dotev = require("dotenv");
const cors = require('cors');
const fileupload = require("express-fileupload");

dotev.config();
const app = express();
const port = process.env.PORT;

app.use(cors())

// Evita que el navegador reutilice respuestas JSON antiguas (clientes, tarjetas,
// etc.). Los archivos de /uploads sí pueden cachearse.
app.use((req, res, next) => {
  if (!req.path.startsWith("/uploads")) {
    res.set("Cache-Control", "no-store");
  }
  next();
});

// La carpeta de subidas vive dentro del proyecto; __dirname funciona tanto en
// local (tecprendimientoAPI/src/uploads) como dentro del contenedor (/app/src/uploads).
app.use('/uploads', express.static(path.join(__dirname, 'src/uploads')));
app.use(fileupload({createParentPath: true}));
app.use(express.json());
app.use(express.text());

app.use(router);

// endpoints y metodo para servir las imagenes
router.get("/uploads/:nameImg", (req, res) => {
  const { nameImg } = req.params;
  return res.sendFile(path.join(__dirname, "src", "uploads", nameImg));
});


app.listen(port, () => {
  console.log(`El servidor está escuchando en el puerto ${port}`);
});
