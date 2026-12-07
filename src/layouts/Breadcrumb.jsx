import { Link } from "react-router-dom";

function Breadcrumb({ items })
{
    return (
        <nav aria-label="breadcrumb" className="mb-0">
            <ol className="breadcrumb mb-0 small">
                {items.map((item, index) => {
                    const isLast = index === items.length - 1;
                    return (
                        <li
                            key={item.label}
                            className={`breadcrumb-item${isLast ? " active" : ""}`}
                            aria-current={isLast ? "page" : undefined}>
                            {item.path && !isLast ? <Link to={item.path}>{item.label}</Link> : item.label}
                        </li>
                    );
                })}
            </ol>
        </nav>
    );
}

export default Breadcrumb;
