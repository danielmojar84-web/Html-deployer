const express = require('express');
const fileUpload = require('express-fileupload');
const fs = require('fs');
const path = require('path');
const AdmZip = require('adm-zip');

const app = express();
const PORT = process.env.PORT || 3030;

app.use(fileUpload());

// Create websites folder if not exists
const websitesDir = path.join(__dirname, 'websites');
if (!fs.existsSync(websitesDir)) fs.mkdirSync(websitesDir);

// Upload route
app.post('/upload', async (req, res) => {
  if (!req.files || !req.files.siteZip) {
    return res.status(400).send('No file uploaded.');
  }

  const zipFile = req.files.siteZip;
  let webname = req.body.webname;

  // Prevent duplicate webnames
  if (!webname) return res.status(400).send('Webname is required.');
  if (fs.existsSync(path.join(websitesDir, webname))) {
    return res.status(400).send('Webname already exists.');
  }

  // Save zip temporarily
  const tempPath = path.join(__dirname, `${webname}.zip`);
  await zipFile.mv(tempPath);

  try {
    const zip = new AdmZip(tempPath);
    const zipEntries = zip.getEntries();

    // Check if index.html exists
    const indexExists = zipEntries.some(e => e.entryName.endsWith('index.html'));
    if (!indexExists) {
      fs.unlinkSync(tempPath);
      return res.status(400).send('index.html not found in zip.');
    }

    // Extract zip to websites/webname
    const extractPath = path.join(websitesDir, webname);
    zip.extractAllTo(extractPath, true);
    fs.unlinkSync(tempPath);

    res.send(`Website deployed at /${webname}`);
  } catch (err) {
    fs.unlinkSync(tempPath);
    res.status(500).send('Error processing zip.');
  }
});

// Serve deployed websites
app.use('/:webname', (req, res, next) => {
  const webname = req.params.webname;
  const sitePath = path.join(websitesDir, webname);

  if (!fs.existsSync(sitePath)) return res.status(404).send('Website not found');

  express.static(sitePath)(req, res, next);
});

// Root route
app.get('/', (req, res) => {
  res.send('HTML Zip Deployer running. Use POST /upload with fields: webname, siteZip.');
});

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
