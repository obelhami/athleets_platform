import express from 'express'

const app = express();
const port = 6000;

app.use(express.json());

app.get('/', (req, res) => {
    res.send('hello world');
})

app.listen(port, () => {
    console.log(`app listening on port ${port}`);
})